import { LibraryItem, ContentType, StoryBible, StoryStructure, ProjectMetadata, ProjectStatus } from '../types';

const STORAGE_KEY_PREFIX = 'STORY_MASTER_LIB::';
const PROJECT_REGISTRY_KEY = 'STORY_MASTER_PROJECTS';
const CURRENT_PROJECT_KEY = 'STORY_MASTER_CURRENT_PROJECT_ID';

// Helper to generate IDs
const generateId = () => Math.random().toString(36).substr(2, 9) + '_' + Date.now();

// --- PROJECT MANAGEMENT (LIFECYCLE CONTROLLER) ---

const getRegistry = (): ProjectMetadata[] => {
    const data = localStorage.getItem(PROJECT_REGISTRY_KEY);
    return data ? JSON.parse(data) : [];
};

const saveRegistry = (registry: ProjectMetadata[]) => {
    localStorage.setItem(PROJECT_REGISTRY_KEY, JSON.stringify(registry));
};

export const getCurrentProjectId = (): string | null => {
    return localStorage.getItem(CURRENT_PROJECT_KEY);
};

export const createProject = (name: string, firstSource: string): ProjectMetadata => {
    const id = generateId();
    const now = Date.now();
    
    const newProject: ProjectMetadata = {
        id,
        name: name || `Truyện Mới ${new Date().toLocaleDateString()}`,
        status: 'ACTIVE',
        createdAt: now,
        lastModified: now,
        description: firstSource.slice(0, 100) + '...'
    };

    const registry = getRegistry();
    registry.unshift(newProject);
    saveRegistry(registry);

    // Set as current
    localStorage.setItem(CURRENT_PROJECT_KEY, id);
    return newProject;
};

export const loadProject = (projectId: string): ProjectMetadata | null => {
    const registry = getRegistry();
    const project = registry.find(p => p.id === projectId);
    if (project) {
        localStorage.setItem(CURRENT_PROJECT_KEY, projectId);
        return project;
    }
    return null;
};

export const finishProject = (projectId: string) => {
    const registry = getRegistry();
    const idx = registry.findIndex(p => p.id === projectId);
    if (idx !== -1) {
        registry[idx].status = 'COMPLETED';
        registry[idx].lastModified = Date.now();
        saveRegistry(registry);
        // We could also do a snapshot/backup here conceptually
    }
};

export const getProjectList = (): ProjectMetadata[] => {
    return getRegistry();
};

export const getActiveProject = (): ProjectMetadata | null => {
    const id = getCurrentProjectId();
    if (!id) return null;
    return getRegistry().find(p => p.id === id) || null;
}

// --- CORE CONTENT ENGINE (Scoped to Project) ---

// Helper: All content keys are now: PREFIX::PROJECT_ID::PATH::VERSION
const getStorageKey = (projectId: string, path: string, version: number) => {
    return `${STORAGE_KEY_PREFIX}${projectId}::${path}::v${version}`;
};

const getSearchPrefix = (projectId: string, path: string) => {
    return `${STORAGE_KEY_PREFIX}${projectId}::${path}`;
};

export const saveContent = (
    type: ContentType,
    path: string,
    content: any,
    summary?: string,
    metadata: any = {}
): LibraryItem => {
    const projectId = getCurrentProjectId();
    if (!projectId) throw new Error("No active project selected in Lifecycle Controller.");

    // Update project last modified
    const registry = getRegistry();
    const pIdx = registry.findIndex(p => p.id === projectId);
    if (pIdx !== -1) {
        registry[pIdx].lastModified = Date.now();
        saveRegistry(registry);
    }

    // Check for existing versions
    const existingItems = listContentByPath(path);
    const version = existingItems.length > 0 ? existingItems.length + 1 : 1;
    
    const id = generateId();
    const timestamp = new Date().toISOString();

    const item: LibraryItem = {
        id,
        loai_noi_dung: type,
        duong_dan: path,
        noi_dung: content,
        tom_tat: summary,
        metadata,
        thoi_gian_tao: timestamp,
        thoi_gian_cap_nhat: timestamp,
        version
    };

    const storageKey = getStorageKey(projectId, path, version);
    
    try {
        localStorage.setItem(storageKey, JSON.stringify(item));
        console.log(`[LIBRARY ENGINE] Saved [${projectId}]: ${path} (v${version})`);
    } catch (e) {
        console.error("[LIBRARY ENGINE] Quota exceeded or save error", e);
        throw new Error("Library Storage Full");
    }

    return item;
};

export const listContentByPath = (pathPrefix: string): LibraryItem[] => {
    const projectId = getCurrentProjectId();
    if (!projectId) return [];

    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(getSearchPrefix(projectId, pathPrefix))) {
            keys.push(key);
        }
    }
    
    const items: LibraryItem[] = [];
    keys.forEach(key => {
        const data = localStorage.getItem(key);
        if (data) items.push(JSON.parse(data));
    });
    
    return items.sort((a, b) => a.version - b.version); // Ascending versions
};

export const getContent = (path: string, version?: number): LibraryItem | null => {
    const projectId = getCurrentProjectId();
    if (!projectId) return null;

    if (version) {
        const key = getStorageKey(projectId, path, version);
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : null;
    } else {
        const items = listContentByPath(path);
        if (items.length === 0) return null;
        return items[items.length - 1]; // Return latest
    }
};

// --- SPECIFIC HELPERS (Unchanged interface, but using scoped storage) ---

export const saveStoryBible = (bible: StoryBible) => {
    saveContent('story_bible', 'STORY_ROOT/STORY_BIBLE', bible, bible.cot_truyen_tong_quat);
    // Index characters safely
    if (bible.nhan_vat && Array.isArray(bible.nhan_vat)) {
        bible.nhan_vat.forEach((char, idx) => {
            saveContent('nhan_vat', `STORY_ROOT/CHARACTERS/${idx}_${char.ten}`, char);
        });
    }
};

export const saveStructure = (structure: StoryStructure) => {
    saveContent('structure', 'STORY_ROOT/STRUCTURE', structure);
};

export const saveItemContent = (
    chapterIdx: number, 
    sectionIdx: number, 
    itemIdx: number, 
    content: string, 
    summary: string
) => {
    const path = `STORY_ROOT/CHAPTERS/CHAPTER_${chapterIdx}/SECTION_${sectionIdx}/ITEM_${itemIdx}`;
    saveContent('muc', path, content, summary, { chapterIdx, sectionIdx, itemIdx });
};

export const loadLatestProjectData = (): { bible: StoryBible | null, structure: StoryStructure | null } => {
    const bibleItem = getContent('STORY_ROOT/STORY_BIBLE');
    const structureItem = getContent('STORY_ROOT/STRUCTURE');
    
    return {
        bible: bibleItem ? bibleItem.noi_dung : null,
        structure: structureItem ? structureItem.noi_dung : null
    };
};

export const loadItemContent = (chapterIdx: number, sectionIdx: number, itemIdx: number): string | undefined => {
    const path = `STORY_ROOT/CHAPTERS/CHAPTER_${chapterIdx}/SECTION_${sectionIdx}/ITEM_${itemIdx}`;
    const item = getContent(path);
    return item ? item.noi_dung : undefined;
};

// --- UTILS ---
export const clearLibrary = () => {
    // Only clears current project
    const projectId = getCurrentProjectId();
    if(projectId) {
        const keys: string[] = [];
        const prefix = `${STORAGE_KEY_PREFIX}${projectId}`;
        for(let i = 0; i< localStorage.length; i++){
            const k = localStorage.key(i);
            if(k && k.startsWith(prefix)) keys.push(k);
        }
        keys.forEach(k => localStorage.removeItem(k));
    }
};