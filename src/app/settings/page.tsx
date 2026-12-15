"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Download, Upload, Trash2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { PaperArt } from "@/components/paper-cloud";
import { copyText } from "@/lib/clipboard";
import { defaultDraft, detailLevels, documentTypes, outputStyles } from "@/lib/mock-data";
import {
  clearAllData,
  portableBackup,
  getExportSettings,
  getGenerationPreferences,
  getModelParams,
  getStorageUsageKB,
  getIndexedDBUsageKB,
  getIndexedDBQuotaMB,
  getIDBStatus,
  getIDBRecordCount,
  importAllData,
  saveExportSettings,
  saveGenerationPreferences,
  saveModelParams,
} from "@/lib/storage";
import type {
  EnvStatusResponse,
  ExportFormat,
  ExportSettings,
  GenerationMode,
  GenerationPreferences,
  ModelParams,
  TestAiResponse,
} from "@/lib/types";


const envTemplate = `AI_API_KEY=your_api_key_here
AI_BASE_URL=https://api.deepseek.com
AI_MODEL=deepseek-v4-pro`;

const generationModes: Array<{ value: GenerationMode; label: string; description: string }> = [
  { value: "prompt", label: "提示词辅助", description: "生成结构化提示词，适合无 API 配置时使用。" },
  { value: "api", label: "API 自动生成", description: "通过服务端模型配置直接生成正文。" },
  { value: "mock", label: "本地示例", description: "用本地规则生成示例，不发送模型请求。" },
];

const chapters = ["模型连接","写作偏好","导出文档","本地数据","快捷键"] as const;

const shortcuts = [
  { keys: ["Ctrl", "Enter"], description: "生成提示词" },
  { keys: ["Ctrl", "Shift", "Enter"], description: "API 生成" },
  { keys: ["Ctrl", "S"], description: "保存历史" },
];

const exportFormats: ExportFormat[] = ["正式文档", "简洁报告", "带页眉页脚"];

export default function SettingsPage() {
  const [envStatus, setEnvStatus] = useState<EnvStatusResponse | null>(null);
  const [checking, setChecking] = useState(false);
  const [testing, setTesting] = useState(false);
  const [chapter, setChapter] = useState<number>(0);
  const [connection, setConnection] = useState<"ok" | "failed" | "unknown">("unknown");
  const [preferences, setPreferences] = useState<GenerationPreferences>({
    generationMode: defaultDraft.generationMode,
    documentType: defaultDraft.documentType,
    detailLevel: defaultDraft.detailLevel,
    outputStyle: defaultDraft.outputStyle,
  });
  const [modelParams, setModelParams] = useState<ModelParams>({ temperature: 0.7, maxTokens: 4096, topP: 0.95 });
  const [exportSettings, setExportSettings] = useState<ExportSettings>({
    defaultFormat: "正式文档",
    filenamePattern: "{productName}_{moduleName}_{date}",
    includeMetadata: true,
  });
  const [storageUsage, setStorageUsage] = useState(0);
  const [idbUsageKB, setIdbUsageKB] = useState<number | null>(null);
  const [idbQuotaMB, setIdbQuotaMB] = useState<number | null>(null);
  const [idbAvailable, setIdbAvailable] = useState(false);
  const [idbDocCount, setIdbDocCount] = useState(0);
  const [idbScreenshotCount, setIdbScreenshotCount] = useState(0);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshStorage = useCallback(() => {
    setStorageUsage(getStorageUsageKB());
    void getIndexedDBUsageKB().then(setIdbUsageKB);
    void getIndexedDBQuotaMB().then(setIdbQuotaMB);
    void getIDBStatus().then((s: { available: boolean; stores: string[] }) => setIdbAvailable(s.available));
    void getIDBRecordCount("documents").then(setIdbDocCount);
    void getIDBRecordCount("screenshots").then(setIdbScreenshotCount);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const saved = getGenerationPreferences();
      if (saved) setPreferences(saved);
      setModelParams(getModelParams());
      setExportSettings(getExportSettings());
      refreshStorage();
      void checkEnvStatus(false);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [refreshStorage]);

  async function checkEnvStatus(showToast = true) {
    setChecking(true);
    if (showToast) setConnection("unknown");
    try {
      const response = await fetch((process.env.NEXT_PUBLIC_PRODDOC_PATH || "") + "/api/env-status", { method: "GET" });
      const data = (await response.json()) as EnvStatusResponse;
      setEnvStatus(data);

      if (showToast) {
        if (data.ready) toast.success("环境配置完整，可以测试 API 连接");
        else toast.warning(data.error || "尚未配置模型服务，请联系管理员。");
      }
    } catch {
      setEnvStatus(null);
      toast.error("无法读取配置状态，请稍后刷新。");
    } finally {
      setChecking(false);
    }
  }

  async function testAiConnection() {
    setTesting(true);
    setConnection("unknown");
    try {
      const response = await fetch((process.env.NEXT_PUBLIC_PRODDOC_PATH || "") + "/api/test-ai", { method: "POST" });
      const data = (await response.json()) as TestAiResponse;

      if (!response.ok || !data.ok) {
        setConnection("failed");
        toast.error(data.error || "API 连接测试失败");
        return;
      }

      setConnection("ok");
      toast.success(data.message || "API 连接正常");
      await checkEnvStatus(false);
    } catch {
      setConnection("failed");
      toast.error("API 连接测试失败，请检查网络或模型服务地址");
    } finally {
      setTesting(false);
    }
  }

  async function copyEnvTemplate() {
    const copied = await copyText(envTemplate);
    if (copied) {
      toast.success(".env.local 模板已复制");
      return;
    }

    toast.error("当前浏览器不支持自动复制，请手动选择模板内容复制");
  }

  function updatePreferences(next: GenerationPreferences) {
    setPreferences(next);
    const saved = saveGenerationPreferences(next);
    if (saved) toast.success("默认生成偏好已保存");
    else toast.error("偏好保存失败，请检查浏览器本地存储");
  }

  function updateModelParams(next: ModelParams) {
    setModelParams(next);
    const saved = saveModelParams(next);
    if (saved) toast.success("模型参数已保存");
    else toast.error("模型参数保存失败");
  }

  function updateExportSettings(next: ExportSettings) {
    setExportSettings(next);
    const saved = saveExportSettings(next);
    if (saved) toast.success("导出设置已保存");
    else toast.error("导出设置保存失败");
  }

  async function handleClearAllData() {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    const ok = await clearAllData();
    if (ok) {
      toast.success("所有数据已清除");
          setPreferences(getGenerationPreferences() ?? {
            generationMode: defaultDraft.generationMode, documentType: defaultDraft.documentType,
            detailLevel: defaultDraft.detailLevel, outputStyle: defaultDraft.outputStyle
          });
          setModelParams(getModelParams());
          setExportSettings(getExportSettings());
      setConfirmClear(false);
      refreshStorage();
    } else {
      toast.error("清除失败");
    }
  }

  async function handleExportData() {
    const data = await portableBackup();
    if (!data) {
      toast.error("备份未完成，请检查截图或大文档是否缺失，保留原始数据。");
      return;
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `proddoc-ai-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("数据已导出");
  }

  function handleImportData(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const data = JSON.parse(e.target?.result as string) as Record<string, unknown>;
        if(!data || typeof data!=="object"||Array.isArray(data))throw Error();
        if(!window.confirm("导入会覆盖备份中对应的数据。请先备份当前内容。继续导入？"))return;
        const ok = await importAllData(data);
        if (ok) {
          toast.success("数据已导入");
          setPreferences(getGenerationPreferences() ?? {
            generationMode: defaultDraft.generationMode, documentType: defaultDraft.documentType,
            detailLevel: defaultDraft.detailLevel, outputStyle: defaultDraft.outputStyle
          });
          setModelParams(getModelParams());
          setExportSettings(getExportSettings());
          refreshStorage();
        } else {
          toast.error("无法恢复该备份。请检查存储空间、截图和历史正文是否完整。");
        }
      } catch {
        toast.error("文件格式无效");
      }
    };
    reader.readAsText(file);
    // Reset so the same file can be re-imported
    event.target.value = "";
  }

  const ready = Boolean(envStatus?.ready);

  return <main className="pd-prefs">
    <aside>
      <div className="pd-index-art"><PaperArt kind="swatches"/><PaperArt kind="pencil"/></div>
      <h1>设置</h1>
      <nav aria-label="设置目录">
        {chapters.map((name,i)=><button key={name} aria-current={chapter===i?"page":undefined}
          onClick={e=>{setChapter(i);setConfirmClear(false);e.currentTarget.scrollIntoView({block:"nearest",inline:"nearest"})}}>
          <small>0{i+1}</small>{name}
        </button>)}
      </nav>
      <Link className="pd-link" href="/workspace"><ArrowLeft size={16}/> 返回工作台</Link>
    </aside>
    <section className="pd-folio" aria-labelledby="chapter-title">
      <header><span>ProdDoc AI　/　设置</span><span>0{chapter+1}　/　05</span></header>
      <h2 id="chapter-title">{chapters[chapter]}</h2>
      {chapter===0&&<>
        <p>生成正文和改写选段时，工作台会通过服务器调用模型。</p>
        <dl>
          <div><dt>当前模型</dt><dd>{envStatus?.model || "—"}</dd></div>
          <div><dt>服务地址</dt><dd>{envStatus?.baseUrlHost || "—"}</dd></div>
          <div><dt>API 密钥</dt><dd>{!envStatus?"—":envStatus.hasApiKey?"已配置 · 仅服务器可读":"待配置"}</dd></div>
        </dl>
        <div className="pd-test-report" role="status" data-result={connection}>
          {testing?"正在请求模型…":checking?"正在检查配置…":connection==="ok"?<><Check size={18}/>连接正常，已收到模型回复</>:connection==="failed"?"未收到有效回复，请稍后重试或联系管理员。":!envStatus?"暂时无法读取配置。":ready?"配置齐全，点击下方按钮可测试连接。":envStatus.error||"配置不完整，请联系管理员。"}
        </div>
        <div className="pd-actions">
          <button type="button" className="pd-btn primary" disabled={checking||testing||!ready} onClick={testAiConnection}>测试 API 连接</button>
          <button type="button" className="pd-link" disabled={checking||testing} onClick={()=>void checkEnvStatus()}><RefreshCw size={15}/> 重新检查</button>
        </div>
        {!process.env.NEXT_PUBLIC_PRODDOC_PATH&&<details><summary>本地配置模板</summary>
          <p>将模板保存至项目根目录的 .env.local，填好密钥后重启服务。请勿提交此文件。</p>
          <pre>{envTemplate}</pre><button className="pd-link" onClick={copyEnvTemplate}>复制模板</button>
        </details>}
      </>}
      {chapter===1&&<>
        <p>新文档会沿用这些选项。已有草稿保留原来的设置。</p>
        <div className="pd-fields">
          <label>默认生成模式<select value={preferences.generationMode} onChange={e=>updatePreferences({...preferences,generationMode:e.target.value as GenerationMode})}>
            {generationModes.map(m=><option value={m.value} key={m.value}>{m.label}</option>)}
          </select></label>
          {([["documentType","文档类型",documentTypes],["detailLevel","详细程度",detailLevels],["outputStyle","输出风格",outputStyles]] as const).map(([key,name,choices])=>
            <label key={key}>{name}<select value={preferences[key]} onChange={e=>updatePreferences({...preferences,[key]:e.target.value})}>{choices.map(v=><option key={v}>{v}</option>)}</select></label>)}
        </div>
        <p>{generationModes.find(m=>m.value===preferences.generationMode)?.description}</p>
        <details><summary>模型参数</summary>
          <p>生成正文时会发送 Temperature。其余两项仅保存在本机。</p>
          {([["temperature","Temperature",0,2,0.1],["maxTokens","Max Output Tokens",1000,8000,1],["topP","Top P",0,1,0.05]] as const).map(([key,name,min,max,step])=>
            <label key={key} className="pd-range">{name}<output>{modelParams[key]}</output>
              <input type="range" min={min} max={max} step={step} value={modelParams[key]} onChange={e=>updateModelParams({...modelParams,[key]:Number(e.target.value)})}/>
            </label>)}
        </details>
      </>}
      {chapter===2&&<>
        <p>在工作台导出 Word 时，可以再为单份文档调整格式。</p>
        <div className="pd-fields single">
          <label>默认导出格式<select value={exportSettings.defaultFormat} onChange={e=>updateExportSettings({...exportSettings,defaultFormat:e.target.value as ExportFormat})}>
            {exportFormats.map(f=><option key={f}>{f}</option>)}
          </select></label>
          <label>文件名模式<input value={exportSettings.filenamePattern} onChange={e=>updateExportSettings({...exportSettings,filenamePattern:e.target.value})}/></label>
          <p>可用字段　{"{productName}　{moduleName}　{date}　{docType}"}</p>
          <label><input type="checkbox" checked={exportSettings.includeMetadata} onChange={e=>updateExportSettings({...exportSettings,includeMetadata:e.target.checked})}/> 加入产品信息和生成日期</label>
        </div>
      </>}
      {chapter===3&&<>
        <p>草稿、历史和截图保存在当前浏览器里。换设备前，请先导出备份。</p>
        <dl>
          <div><dt>本地存储</dt><dd>{storageUsage} KB</dd></div>
          <div><dt>文档和截图</dt><dd>{idbAvailable?idbDocCount+" 份文档 · "+idbScreenshotCount+" 张截图":"数据库不可用"}</dd></div>
          <div><dt>浏览器存储估算</dt><dd>{idbUsageKB??"—"} KB　/　{idbQuotaMB??"—"} MB</dd></div>
        </dl>
        <div className="pd-actions">
          <button className="pd-btn" onClick={handleExportData}><Download size={16}/> 导出备份</button>
          <button className="pd-btn" onClick={()=>fileInputRef.current?.click()}><Upload size={16}/> 导入备份</button>
          <input ref={fileInputRef} type="file" accept=".json,application/json" hidden onChange={handleImportData}/>
        </div>
        {confirmClear&&<p role="alert">清空后无法撤销。请确认已备份所有需要保留的文档和截图。</p>}
        <div className="pd-actions"><button className="pd-danger" onClick={handleClearAllData}><Trash2 size={15}/>{confirmClear?"确认清空全部本地数据":"清空本地数据"}</button>
          {confirmClear&&<button onClick={()=>setConfirmClear(false)}>取消</button>}</div>
      </>}
      {chapter===4&&<>
        <p>在工作台使用快捷键。Mac 上可用 ⌘ 代替 Ctrl。</p>
        <dl>{shortcuts.map(s=><div key={s.description}><dt>{s.description}</dt><dd>{s.keys.map(k=><kbd key={k}>{k}</kbd>)}</dd></div>)}</dl>
      </>}
      <footer><Link className="pd-link" href="/workspace"><ArrowLeft size={16}/> 返回工作台</Link><PaperArt kind={chapter===0?"brief":chapter===1?"memo":chapter===2?"stamp":chapter===3?"file":"outline"}/></footer>
    </section>
  </main>;
}
