import { GoogleGenAI, Type } from "@google/genai";
import { StoryBible, StoryStructure } from '../types';
import { SYSTEM_ANALYZER_PROMPT, SYSTEM_STRUCTURE_PROMPT, SYSTEM_UPDATE_PROMPT, constructWriterPrompt, constructContinuePrompt } from './prompts';

// NOTE: Creating instance inside functions to ensure fresh API key if user changes it
const getAI = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

const cleanAndParseJSON = <T>(text: string): T => {
    // 1. Loose Markdown Stripping (Handles truncated streams where closing ``` is missing)
    let cleaned = text.trim();
    if (cleaned.startsWith('```json')) {
        cleaned = cleaned.substring(7);
    } else if (cleaned.startsWith('```')) {
        cleaned = cleaned.substring(3);
    }
    
    // If it *does* contain a closing block (even if malformed), try to find it
    const lastTickIndex = cleaned.lastIndexOf('```');
    if (lastTickIndex > 0) {
        cleaned = cleaned.substring(0, lastTickIndex);
    }
    
    cleaned = cleaned.trim();

    // 2. Initial Parse Attempt
    try {
        return JSON.parse(cleaned) as T;
    } catch (e) {
        console.warn("[JSON REPAIR] Parse failed. Attempting repair...", e);
    }

    // 3. REPAIR STRATEGY 1: Stack Balancing & String Closing
    let repaired = cleaned;
    
    try {
        const stack: string[] = [];
        let inString = false;
        let isEscaped = false;

        for (let i = 0; i < cleaned.length; i++) {
            const char = cleaned[i];
            
            if (isEscaped) {
                isEscaped = false;
                continue;
            }
            
            if (char === '\\') {
                isEscaped = true;
                continue;
            }
            
            if (char === '"') {
                inString = !inString;
                continue;
            }
            
            if (inString) continue;
            
            if (char === '{') stack.push('}');
            else if (char === '[') stack.push(']');
            else if (char === '}') {
                if (stack.length > 0 && stack[stack.length - 1] === '}') stack.pop();
            } else if (char === ']') {
                if (stack.length > 0 && stack[stack.length - 1] === ']') stack.pop();
            }
        }

        if (inString) repaired += '"';

        const trimmedTail = repaired.trimEnd();
        if (trimmedTail.endsWith(',')) {
            repaired = trimmedTail.slice(0, -1);
        } else if (trimmedTail.endsWith(':')) {
            repaired = trimmedTail + ' null';
        }

        while (stack.length > 0) {
            repaired += stack.pop();
        }

        return JSON.parse(repaired) as T;

    } catch (repairError) {
        console.warn("[JSON REPAIR] Strategy 1 failed. Attempting Strategy 2 (Aggressive Salvage)...");
    }

    // 4. REPAIR STRATEGY 2: Aggressive Salvage
    try {
        const lastObjectClose = cleaned.lastIndexOf('},');
        const lastArrayClose = cleaned.lastIndexOf(']');
        
        let cutoff = -1;

        if (lastObjectClose !== -1 && lastObjectClose > lastArrayClose) {
            cutoff = lastObjectClose + 1;
        } else if (lastArrayClose !== -1) {
             cutoff = lastArrayClose + 1;
        } else {
             const lastCurly = cleaned.lastIndexOf('}');
             if (lastCurly !== -1) cutoff = lastCurly + 1;
        }

        if (cutoff > 0) {
            let truncated = cleaned.substring(0, cutoff);
            
            // Re-run stack balancing
            const stack: string[] = [];
            let inString = false;
            let isEscaped = false;

             for (let i = 0; i < truncated.length; i++) {
                const char = truncated[i];
                if (isEscaped) { isEscaped = false; continue; }
                if (char === '\\') { isEscaped = true; continue; }
                if (char === '"') { inString = !inString; continue; }
                if (inString) continue;
                if (char === '{') stack.push('}');
                else if (char === '[') stack.push(']');
                else if (char === '}') {
                    if (stack.length > 0 && stack[stack.length - 1] === '}') stack.pop();
                } else if (char === ']') {
                    if (stack.length > 0 && stack[stack.length - 1] === ']') stack.pop();
                }
            }
            
            while(stack.length > 0) truncated += stack.pop();
            
            console.log("[JSON REPAIR] Strategy 2 success. Salvaged content length:", truncated.length);
            return JSON.parse(truncated) as T;
        }
    } catch (salvageError) {
        console.error("[JSON REPAIR] All strategies failed.");
    }

    throw new Error(`JSON Parse Failed: Input is too malformed or truncated.`);
}

export const analyzeStory = async (input: string): Promise<StoryBible> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview', 
    contents: input,
    config: {
      systemInstruction: SYSTEM_ANALYZER_PROMPT,
      responseMimeType: "application/json",
      temperature: 0.5,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
            ten_truyen: { type: Type.STRING },
            the_loai: { type: Type.ARRAY, items: { type: Type.STRING } },
            boi_canh: { type: Type.STRING },
            nhan_vat: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        ten: { type: Type.STRING },
                        vai_tro: { type: Type.STRING },
                        mo_ta: { type: Type.STRING },
                        tinh_cach: { type: Type.STRING, nullable: true },
                        dong_luc: { type: Type.STRING, nullable: true },
                    }
                }
            },
            chu_de: { type: Type.ARRAY, items: { type: Type.STRING } },
            cot_truyen_tong_quat: { type: Type.STRING }
        }
      }
    }
  });

  if (!response.text) throw new Error("Không nhận được phản hồi từ Agent Phân Tích.");
  
  const bible = cleanAndParseJSON<StoryBible>(response.text);
  
  // FAILSAFE: Ensure arrays exist even if repair logic missed them
  if (!Array.isArray(bible.nhan_vat)) bible.nhan_vat = [];
  if (!Array.isArray(bible.the_loai)) bible.the_loai = [];
  if (!Array.isArray(bible.chu_de)) bible.chu_de = [];

  // SOURCE GUARDIAN LOGIC: Attach immutable original source
  bible.original_source = input;
  
  return bible;
};

export const updateStoryBible = async (currentBible: StoryBible, newContent: string): Promise<StoryBible> => {
    const ai = getAI();
    const inputContext = JSON.stringify(currentBible);
    
    const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: `STORY_BIBLE_HIEN_TAI:\n${inputContext}\n\nTHONG_TIN_BO_SUNG:\n${newContent}`,
        config: {
            systemInstruction: SYSTEM_UPDATE_PROMPT,
            temperature: 0.4,
            responseMimeType: "application/json"
        }
    });

    if (!response.text) throw new Error("Agent Update không phản hồi.");
    
    const updatedBible = cleanAndParseJSON<StoryBible>(response.text);
    
    // GUARDIAN LOGIC: Merge sources safely
    updatedBible.original_source = currentBible.original_source; // Keep original
    updatedBible.additional_sources = [
        ...(currentBible.additional_sources || []),
        {
            id: Math.random().toString(36).substr(2, 9),
            content: newContent,
            timestamp: new Date().toISOString()
        }
    ];

    // Ensure array safety for update as well
    if (!Array.isArray(updatedBible.nhan_vat)) updatedBible.nhan_vat = [];

    return updatedBible;
};

export const generateStructure = async (bible: StoryBible): Promise<StoryStructure> => {
  const ai = getAI();
  const inputContext = JSON.stringify(bible);
  
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: `Thông tin Story Bible: ${inputContext}`,
    config: {
      systemInstruction: SYSTEM_STRUCTURE_PROMPT,
      temperature: 0.6,
      responseMimeType: "application/json",
    }
  });

  if (!response.text) throw new Error("Không nhận được phản hồi từ Agent Cấu Trúc.");
  
  const struct = cleanAndParseJSON<StoryStructure>(response.text);
  // FAILSAFE: Ensure structure root array exists
  if (!Array.isArray(struct.chuong)) struct.chuong = [];
  
  return struct;
};

export const writeItemContent = async (
    bible: StoryBible, 
    chapter: any, 
    section: any, 
    item: any,
    previousSummary: string
): Promise<string> => {
    const ai = getAI();
    const prompt = constructWriterPrompt(bible, chapter, section, item, previousSummary);

    const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: prompt,
        config: {
            temperature: 0.7, 
            topK: 40,
        }
    });

    return response.text || "";
};

export const continueWriting = async (
    bible: StoryBible,
    context: string,
    existingContent: string
): Promise<string> => {
    const ai = getAI();
    const prompt = constructContinuePrompt(bible, context, existingContent);
    
    const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: prompt,
        config: {
            temperature: 0.75
        }
    });

    return response.text || "";
}