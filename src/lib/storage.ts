import { getIDBStatus as _getIDBStatus, getIDBRecordCount as _getIDBRecordCount } from "./db";
export const getIDBStatus = _getIDBStatus;
export const getIDBRecordCount = _getIDBRecordCount;

import type {
  ActiveDocument,
  ActiveTemplate,
  CustomTemplate,
  ExportSettings,
  ExtractedDocumentStructure,
  GenerationPreferences,
  HistoryActivity,
  HistoryRecord,
  ModelParams,
  ScreenshotItem,
  WorkspaceDraft,
} from "@/lib/types";

import { idbGet, idbSet, idbDelete, idbClear, estimateIDBUsage } from "@/lib/db";

const historyKey = "proddoc-ai-history";
const draftKey = "proddoc-ai-workspace-draft";
const activeTemplateKey = "proddoc-ai-active-template";
const generationPreferencesKey = "proddoc-ai-generation-preferences";
const customTemplatesKey = "proddoc-ai-custom-templates";
const activeDocumentKey = "proddoc-ai-active-document";
const activityKey = "proddoc-ai-activity-log";
const templateParseKey = "proddoc-ai-template-parse-state";
const modelParamsKey = "proddoc-ai-model-params";
const exportSettingsKey = "proddoc-ai-export-settings";
function canUseStorage() {
  try {return typeof window!=="undefined" && Boolean(window.localStorage)}catch{return false}
}
export function detachTemplate(){localStorage.removeItem(activeTemplateKey)}

export function getHistoryRecords(): HistoryRecord[] {
  if (!canUseStorage()) return [];

  try {
    const raw = localStorage.getItem(historyKey);
    return raw ? (JSON.parse(raw) as HistoryRecord[]) : [];
  } catch {
    return [];
  }
}

/**
 * Load history records and hydrate any content stored in IndexedDB.
 * Large document content (>50KB) is offloaded to IndexedDB to avoid
 * hitting the 5MB localStorage limit.
 */
export async function getHistoryRecordsAsync(): Promise<HistoryRecord[]> {
  const records = getHistoryRecords();
  const hydrated = await Promise.all(
    records.map(async (record) => {
      if (record.content) return record;
      // Empty content may indicate it was offloaded to IndexedDB
      const idbContent = await idbGet<{ content: string }>("documents", `history-${record.id}`);
      if (idbContent?.content) {
        return { ...record, content: idbContent.content };
      }
      return record;
    })
  );
  return hydrated;
}

export function saveHistoryRecord(record: HistoryRecord) {
  if (!canUseStorage()) return false;

  try {
    const records = getHistoryRecords();

    // Synchronous callers must never publish a dangling IndexedDB reference.
    const recordToSave=record;

    localStorage.setItem(historyKey, JSON.stringify([recordToSave, ...records]));

    // Also log as a document activity
    addActivity({
      type: "document",
      title: record.title,
      description: `${record.documentType} · ${record.parentModule}/${record.moduleName}`,
      productName: record.productName,
      moduleName: record.moduleName,
      content:record.content.length<50000?record.content:undefined,
    });

    return true;
  } catch {
    // Storage can fail when the browser quota is exceeded or localStorage is disabled.
    return false;
  }
}

export function deleteHistoryRecord(id: string) {
  if (!canUseStorage()) return [];

  try {
    const nextRecords = getHistoryRecords().filter((record) => record.id !== id);
    localStorage.setItem(historyKey, JSON.stringify(nextRecords));
    // Clean up IndexedDB content if it was offloaded
    void idbDelete("documents", `history-${id}`);
    return nextRecords;
  } catch {
    return getHistoryRecords();
  }
}

export async function saveSnapshot(record: HistoryRecord) {
  if(!record.content.trim())return false;
  if(record.content.length<=50*1024)return saveHistoryRecord(record);
  const key="history-"+record.id;
  try {
    await idbSet("documents",key,{content:record.content});
    const saved=await idbGet<{content:string}>("documents",key);
    if(saved?.content!==record.content)return false;
    const ok=saveHistoryRecord({...record,content:""});
    if(!ok)await idbDelete("documents",key);
    return ok;
  }catch{return false}
}

let pending=Promise.resolve(true);
export function saveWorkspaceDraft(draft:WorkspaceDraft):Promise<boolean>{
  const write=async()=>{
    if(!canUseStorage())return false;
    try{
      const screenshots=await Promise.all((draft.screenshots||[]).map(async s=>{
        if(s.dataUrl){
          const stored=await idbGet<ScreenshotItem>("screenshots",s.id);
          if(stored?.dataUrl!==s.dataUrl)await idbSet("screenshots",s.id,s);
        }else if(!(await idbGet<ScreenshotItem>("screenshots",s.id))?.dataUrl)return Promise.reject(Error("Screenshot missing"));
        return {...s,dataUrl:""};
      }));
      const next={...draft,screenshots,savedAt:new Date().toISOString()};
      localStorage.setItem(draftKey,JSON.stringify(next));
      return true;
    }catch{return false}
  };
  pending=pending.then(write,write);
  return pending;
}


export function getWorkspaceDraft(): WorkspaceDraft | null {
  if (!canUseStorage()) return null;

  try {
    const raw = localStorage.getItem(draftKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WorkspaceDraft;
    return {
      ...parsed,
      generationMode: parsed.generationMode ?? "prompt",
      referenceFiles: parsed.referenceFiles ?? [],
      screenshots: parsed.screenshots ?? [],
    };
  } catch {
    return null;
  }
}

/**
 * Load workspace draft and hydrate screenshots from IndexedDB.
 * Screenshots with empty dataUrl are references — the real data lives in IndexedDB.
 */
export async function getWorkspaceDraftAsync(): Promise<WorkspaceDraft | null> {

  await pending;
  const current=getWorkspaceDraft();
  if(!current||!current.screenshots.length)return current;

  const hydrated = await Promise.all(
    current.screenshots.map(async (s) => {
      if (s.dataUrl) return s; // already has data
      const idbItem = await idbGet<ScreenshotItem>("screenshots", s.id);
      if(!idbItem?.dataUrl)throw Error("未找到截图 "+s.name+"，已停止自动覆盖。");
      return idbItem;
    })
  );

  return {...current,screenshots:hydrated};
}

export function clearWorkspaceDraft() {
  if (!canUseStorage()) return;

  try {
    localStorage.removeItem(draftKey);
  } catch {
    // Ignore unavailable storage.
  }
}

export function saveActiveTemplate(template: ActiveTemplate) {
  if (!canUseStorage()) return false;

  try {
    localStorage.setItem(activeTemplateKey, JSON.stringify(template));
    return true;
  } catch {
    return false;
  }
}

export function getActiveTemplate(): ActiveTemplate | null {
  if (!canUseStorage()) return null;

  try {
    const raw = localStorage.getItem(activeTemplateKey);
    return raw ? (JSON.parse(raw) as ActiveTemplate) : null;
  } catch {
    return null;
  }
}

export function saveGenerationPreferences(preferences: GenerationPreferences) {
  if (!canUseStorage()) return false;

  try {
    localStorage.setItem(generationPreferencesKey, JSON.stringify(preferences));
    return true;
  } catch {
    return false;
  }
}

export function getGenerationPreferences(): GenerationPreferences | null {
  if (!canUseStorage()) return null;

  try {
    const raw = localStorage.getItem(generationPreferencesKey);
    return raw ? (JSON.parse(raw) as GenerationPreferences) : null;
  } catch {
    return null;
  }
}

export function getCustomTemplates(): CustomTemplate[] {
  if (!canUseStorage()) return [];

  try {
    const raw = localStorage.getItem(customTemplatesKey);
    return raw ? (JSON.parse(raw) as CustomTemplate[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomTemplate(template: CustomTemplate) {
  if (!canUseStorage()) return false;

  try {
    const templates = getCustomTemplates();
    const nextTemplates = [
      template,
      ...templates.filter((item) => item.id !== template.id),
    ];
    localStorage.setItem(customTemplatesKey, JSON.stringify(nextTemplates));
    return true;
  } catch {
    return false;
  }
}

export function updateCustomTemplate(template: CustomTemplate) {
  if (!canUseStorage()) return false;

  try {
    const templates = getCustomTemplates();
    localStorage.setItem(
      customTemplatesKey,
      JSON.stringify(templates.map((item) => (item.id === template.id ? template : item)))
    );
    return true;
  } catch {
    return false;
  }
}

export function deleteCustomTemplate(id: string) {
  if (!canUseStorage()) return [];

  try {
    const nextTemplates = getCustomTemplates().filter((template) => template.id !== id);
    localStorage.setItem(customTemplatesKey, JSON.stringify(nextTemplates));
    return nextTemplates;
  } catch {
    return getCustomTemplates();
  }
}

export function saveActiveDocument(document: ActiveDocument) {
  if(!canUseStorage())return false;
  try{
    const draft={...document.draft,documentContent:document.content,
      screenshots:document.draft.screenshots.map(s=>({...s,dataUrl:""})),
      savedAt:new Date().toISOString()};
    const previous=localStorage.getItem(activeDocumentKey);
    localStorage.setItem(activeDocumentKey,JSON.stringify({...document,draft}));
    try{localStorage.setItem(draftKey,JSON.stringify(draft))}
    catch{
      if(previous===null)localStorage.removeItem(activeDocumentKey);
      else localStorage.setItem(activeDocumentKey,previous);
      return false;
    }
    return true;
  }catch{return false}
}

export function getActiveDocument(): ActiveDocument | null {
  if (!canUseStorage()) return null;

  try {
    const raw = localStorage.getItem(activeDocumentKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveDocument;
    return {
      ...parsed,
      draft: {
        ...parsed.draft,
        referenceFiles: parsed.draft.referenceFiles ?? [],
        screenshots: parsed.draft.screenshots ?? [],
      },
    };
  } catch {
    return null;
  }
}

export function updateActiveDocument(document: ActiveDocument) {
  return saveActiveDocument({ ...document, updatedAt: new Date().toISOString() });
}

export function clearActiveDocument() {
  if (!canUseStorage()) return;

  try {
    localStorage.removeItem(activeDocumentKey);
  } catch {
    // Ignore unavailable storage.
  }
}

// --- Activity Log ---

export function getActivityLog(): HistoryActivity[] {
  if (!canUseStorage()) return [];

  try {
    const raw = localStorage.getItem(activityKey);
    return raw ? (JSON.parse(raw) as HistoryActivity[]) : [];
  } catch {
    return [];
  }
}

export function addActivity(activity: Omit<HistoryActivity, "id" | "createdAt">) {
  if (!canUseStorage()) return false;

  try {
    const log = getActivityLog();
    const entry: HistoryActivity = {
      ...activity,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    };
    localStorage.setItem(activityKey, JSON.stringify([entry, ...log]));
    return true;
  } catch {
    return false;
  }
}

export function deleteActivity(id: string) {
  if (!canUseStorage()) return [];

  try {
    const next = getActivityLog().filter((a) => a.id !== id);
    localStorage.setItem(activityKey, JSON.stringify(next));
    return next;
  } catch {
    return getActivityLog();
  }
}

// --- Template Parse State ---

export type TemplateParseState = {
  isParsing: boolean;
  progress: number;
  sourceText: string;
  fileName: string;
  result?: ExtractedDocumentStructure;
  requirement?: string;
  template?: CustomTemplate;
};

export function getTemplateParseState(): TemplateParseState | null {
  if (!canUseStorage()) return null;

  try {
    const raw = localStorage.getItem(templateParseKey);
    return raw ? (JSON.parse(raw) as TemplateParseState) : null;
  } catch {
    return null;
  }
}

export function saveTemplateParseState(state: TemplateParseState) {
  if (!canUseStorage()) return false;

  try {
    localStorage.setItem(templateParseKey, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearTemplateParseState() {
  if (!canUseStorage()) return;

  try {
    localStorage.removeItem(templateParseKey);
  } catch {
    // Ignore unavailable storage.
  }
}

// --- Model Params ---

const defaultModelParams: ModelParams = {
  temperature: 0.7,
  maxTokens: 4096,
  topP: 0.95,
};

export function getModelParams(): ModelParams {
  if (!canUseStorage()) return defaultModelParams;

  try {
    const raw = localStorage.getItem(modelParamsKey);
    if (!raw) return defaultModelParams;
    const parsed = JSON.parse(raw) as Partial<ModelParams>;
    return { ...defaultModelParams, ...parsed };
  } catch {
    return defaultModelParams;
  }
}

export function saveModelParams(params: ModelParams): boolean {
  if (!canUseStorage()) return false;

  try {
    localStorage.setItem(modelParamsKey, JSON.stringify(params));
    return true;
  } catch {
    return false;
  }
}

// --- Export Settings ---

const defaultExportSettings: ExportSettings = {
  defaultFormat: "正式文档",
  filenamePattern: "{productName}_{moduleName}_{date}",
  includeMetadata: true,
};

export function getExportSettings(): ExportSettings {
  if (!canUseStorage()) return defaultExportSettings;

  try {
    const raw = localStorage.getItem(exportSettingsKey);
    if (!raw) return defaultExportSettings;
    const parsed = JSON.parse(raw) as Partial<ExportSettings>;
    return { ...defaultExportSettings, ...parsed };
  } catch {
    return defaultExportSettings;
  }
}

export function saveExportSettings(settings: ExportSettings): boolean {
  if (!canUseStorage()) return false;

  try {
    localStorage.setItem(exportSettingsKey, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

// --- Data Management ---

const allStorageKeys = [
  historyKey,
  draftKey,
  activeTemplateKey,
  generationPreferencesKey,
  customTemplatesKey,
  activeDocumentKey,
  activityKey,
  templateParseKey,
  modelParamsKey,
  exportSettingsKey,
];

export function getStorageUsageKB(): number {
  if (!canUseStorage()) return 0;

  let total = 0;
  for (const key of allStorageKeys) {
    const raw = localStorage.getItem(key);
    if (raw) total += raw.length * 2; // UTF-16
  }
  return Math.round(total / 1024);
}

/**
 * Get IndexedDB storage usage estimate.
 * Returns usage in KB, or null if the API is unavailable.
 */
export async function getIndexedDBUsageKB(): Promise<number | null> {
  const estimate = await estimateIDBUsage();
  if (!estimate) return null;
  return Math.round(estimate.usage / 1024);
}

/**
 * Get IndexedDB quota estimate in MB.
 * Returns quota in MB, or null if the API is unavailable.
 */
export async function getIndexedDBQuotaMB(): Promise<number | null> {
  const estimate = await estimateIDBUsage();
  if (!estimate) return null;
  return Math.round(estimate.quota / (1024 * 1024));
}

export async function clearAllData():Promise<boolean> {
  if (!canUseStorage()) return false;

  try {
    await pending;
    await Promise.all([idbClear("documents"),idbClear("screenshots")]);
    for(const key of allStorageKeys)localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function exportAllData(): Record<string, unknown> | null {
  if (!canUseStorage()) return null;

  try {
    const data: Record<string, unknown> = {};
    for (const key of allStorageKeys) {
      const raw = localStorage.getItem(key);
      if (raw) {
        try {
          data[key] = JSON.parse(raw);
        } catch {
          data[key] = raw;
        }
      }
    }
    return data;
  } catch {
    return null;
  }
}

type Backup=Record<string,unknown>;
export async function portableBackup():Promise<Backup|null>{
  try{
    await pending;
    const backup=exportAllData();
    if(!backup)return null;
    const draft=await getWorkspaceDraftAsync();
    if(draft)backup[draftKey]=draft;
    const active=getActiveDocument();
    if(active){
      const screenshots=await Promise.all(active.draft.screenshots.map(async s=>{
        const shot=s.dataUrl?s:await idbGet<ScreenshotItem>("screenshots",s.id);
        if(!shot?.dataUrl)throw Error("Missing screenshot");
        return shot;
      }));
      backup[activeDocumentKey]={...active,draft:{...active.draft,screenshots}};
    }
    if(backup[historyKey]){
      const history=await getHistoryRecordsAsync();
      if(history.some(h=>!h.content))return null;
      backup[historyKey]=history;
    }
    return backup;
  }catch{return null}
}

export async function importAllData(data:Backup):Promise<boolean>{
  if(!canUseStorage()||!data||typeof data!=="object"||Array.isArray(data))return false;
  const keys=Object.keys(data).filter(k=>allStorageKeys.includes(k));
  if(!keys.length)return false;
  await pending;
  const previous=new Map(keys.map(k=>[k,localStorage.getItem(k)]));
  const copies:string[]=[];
  try{
    const batch=structuredClone(data);
    const arrayKeys=[activityKey,historyKey,customTemplatesKey];
    for(const key of keys){
      const value=batch[key];
      if(!value||typeof value!=="object"||arrayKeys.includes(key)!==Array.isArray(value))throw Error();
      if(Array.isArray(value)&&value.some(v=>typeof v?.id!=="string"))throw Error();
    }
    async function pack(d:WorkspaceDraft){
      if(typeof d?.documentContent!=="string"||typeof d.productName!=="string"||typeof d.moduleName!=="string"||
          !Array.isArray(d.screenshots??[])||!Array.isArray(d.referenceFiles??[])||!Array.isArray(d.modules??[]))throw Error();
      for(const s of d.screenshots||[]){
        if(!s.dataUrl?.startsWith("data:image/"))throw Error();
        const key="import-"+crypto.randomUUID();
        await idbSet("screenshots",key,{...s,id:key});copies.push(key);
        if((await idbGet<ScreenshotItem>("screenshots",key))?.dataUrl!==s.dataUrl)throw Error();
        s.id=key;s.dataUrl="";
      }
    }
    if(batch[draftKey])await pack(batch[draftKey] as WorkspaceDraft);
    if(batch[activeDocumentKey])await pack((batch[activeDocumentKey] as ActiveDocument).draft);
    for(const record of (batch[historyKey]||[]) as HistoryRecord[]){
      if(typeof record.content!=="string"||!record.content.trim())throw Error();
      if(record.content.length>50*1024){
        const existing=await idbGet<{content:string}>("documents","history-"+record.id);
        if(existing&&existing.content!==record.content)throw Error("History ID conflict");
        if(!existing){
          const key="history-"+record.id;
          await idbSet("documents",key,{content:record.content});copies.push(key);
          if((await idbGet<{content:string}>("documents",key))?.content!==record.content)throw Error();
        }
        record.content="";
      }
    }
    for(const key of keys)localStorage.setItem(key,JSON.stringify(batch[key]));
    return true;
  }catch{
    for(const key of keys)localStorage.removeItem(key);
    for(const [key,raw] of previous)if(raw!==null)localStorage.setItem(key,raw);
    await Promise.allSettled(copies.map(k=>idbDelete(k.startsWith("history-")?"documents":"screenshots",k)));
    return false;
  }
}
