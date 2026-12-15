// Run with node scripts/check-workflow.cjs. No credentials, external services or existing user data.
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), ts = require("typescript");
const JSZip = require("jszip");
const root=path.resolve(__dirname,"../src").replaceAll("\\","/");
require.extensions[".ts"]=(mod,file)=>{
  const source=fs.readFileSync(file,"utf8").replaceAll('"@/', '"'+root+'/');
  mod._compile(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022}}).outputText,file);
};
const downloads=[];
require("file-saver").saveAs=(blob,name)=>downloads.push({blob,name});
const db=require("../src/lib/db.ts"), entries=new Map();
db.idbGet=async (s,id)=>entries.get(s+id);
db.idbSet=async (s,id,v)=>entries.set(s+id,structuredClone(v));
db.idbClear=async s=>{for(const k of entries.keys())if(k.startsWith(s))entries.delete(k)};
db.idbDelete=async(s,id)=>entries.delete(s+id);
const local=new Map();
const memory={getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)};
Object.defineProperty(globalThis,"localStorage",{value:memory,configurable:true});
globalThis.window={localStorage:memory};
const {sample,sampleDocument,hasDraftMaterial,previewModules,applyRevision,paragraph,snapshot}=require("../src/lib/workflow.ts");
const {exportDocx,exportMarkdown,batchExportDocx}=require("../src/lib/export-docx.ts");
const {templates,defaultDraft}=require("../src/lib/mock-data.ts");
const {buildPrompt}=require("../src/lib/prompt-builder.ts");
const {generateMockDocument}=require("../src/lib/document-generator.ts");
const storage=require("../src/lib/storage.ts");

(async()=>{
  assert(!hasDraftMaterial(null));
  assert(!hasDraftMaterial({...defaultDraft,savedAt:"2026-12-01"}));
  for(const material of [
    {screenshots:[{id:"1"}]}, {referenceFiles:[{id:"2"}]}, {referenceWriting:"只填了参考资料"},
    {specialRequirements:"请保留操作步骤"}, {activeTemplateId:"my-template"}, {keywords:"客户"},
    {modules:[{parent:"客服",child:"转交"}]}, {documentContent:"修改后的正文"}, {prompt:"自定义提示词"},
    {productType:"CRM 系统"}, {targetUser:"实施交付人员"}
  ])assert(hasDraftMaterial({...defaultDraft,...material}),Object.keys(material)[0]);
  const demo=sampleDocument();
  assert.equal(demo.moduleName,"任务协作");
  assert.equal(demo.initialDocumentContent,demo.documentContent);
  assert.equal(demo.sourceMode,"mock");
  assert(hasDraftMaterial(demo));
  await exportDocx(snapshot(demo),{format:"minimal"});
  const demoZip=await JSZip.loadAsync(await downloads.pop().blob.arrayBuffer());
  const demoXml=await demoZip.file("word/document.xml").async("string");
  for(const section of ["任务协作操作说明","一、功能概述","二、创建任务","三、跟进与完成","四、注意事项","选择负责人"])
    assert(demoXml.includes(section),section);
  console.log("PASS • draft protection and sample Word contents");
  const d=sample();
  assert.equal(d.modules.length,3);
  assert.equal(templates.length,6);
  for(const t of templates){
    const p=buildPrompt({...d,activeTemplateName:t.name,activeTemplateStructure:t.structure});
    assert(p.includes(t.name)&&p.includes("任务协作"));
  }
  const rows=previewModules("客服协作 > 任务协作\n新模块＞任务协作\n\n独立项\n只写父项-\n系统—前端-工具",d.modules);
  assert.deepEqual(rows.map(r=>r.issue),["重复","","空行","","缺少一级模块或功能模块",""]);
  assert.equal(rows[5].child,"前端-工具");
  assert.equal(rows[3].parent,"未分类");
  assert(generateMockDocument({...d,prompt:buildPrompt(d)}).includes("任务协作"));
  const body="范围\n在任务协作中指定负责人\n下一段",r={start:4,end:8,text:"任务协作"};
  const rev={original:body,range:r,proposal:"工单流转",mode:"selection"};
  const updated=applyRevision(rev,body,r);
  assert.equal(updated,"范围\n在工单流转中指定负责人\n下一段");
  assert.equal(applyRevision(rev,body+"修改",r),null);
  assert.equal(applyRevision(rev,body,null),null);
  assert.equal(applyRevision(rev,body,{...r,start:1}),null);
  const para=paragraph(body,5);
  assert.equal(applyRevision({...rev,range:para,mode:"polish"},body,para),"范围\n工单流转\n下一段");
  assert.equal(applyRevision({...rev,mode:"full"},body,null),"工单流转");
  assert.equal(applyRevision({...rev,mode:"append"},body,null),body+"\n\n工单流转");
  const old=snapshot({...d,documentContent:body});
  assert(await storage.saveSnapshot(old));
  const current=snapshot({...d,moduleName:"工单流转",documentContent:updated});
  for(const format of ["formal","minimal","with-header-footer"]){
    await exportDocx(current,{format});
    const {blob,name}=downloads.pop();
    assert.match(name,/工单流转.*docx$/);
    const zip=await JSZip.loadAsync(await blob.arrayBuffer());
    const xml=await zip.file("word/document.xml").async("string");
    assert(xml.includes("在工单流转中指定负责人")&&!xml.includes("任务协作"));
    assert.equal(xml.includes("产品名称"),format!=="minimal");
    if(format==="with-header-footer"){
      assert(await zip.file("word/header1.xml").async("string").then(t=>t.includes("工单流转")));
      assert(await zip.file("word/footer1.xml").async("string").then(t=>t.includes("PAGE")));
    }
  }
  exportMarkdown(current);
  assert((await downloads.pop().blob.text()).includes(updated));
  await batchExportDocx([old,old]);
  const archive=await JSZip.loadAsync(await downloads.pop().blob.arrayBuffer());
  assert.equal(archive.file(/\.docx$/).length,2);
  const large="一".repeat(53000);
  assert(await storage.saveSnapshot(snapshot({...d,documentContent:large})));
  const image={id:"image",name:"图.png",dataUrl:"data:image/png;base64,AAAA"};
  assert(await storage.saveWorkspaceDraft({...d,screenshots:[image]}));
  const backup=await storage.portableBackup();
  assert(backup);assert(await storage.clearAllData());
  assert(await storage.importAllData(JSON.parse(JSON.stringify(backup))));
  const records=await storage.getHistoryRecordsAsync();
  assert.equal(records[1].content,body);assert.equal(records[0].content,large);
  assert.equal((await storage.getWorkspaceDraftAsync()).screenshots[0].dataUrl,image.dataUrl);
  assert.equal(await storage.importAllData({"proddoc-ai-history":[{id:"bad",content:""}]}),false);
  const setter=memory.setItem;memory.setItem=()=>{throw Error("quota")};
  assert.equal(await storage.saveWorkspaceDraft(d),false);
  memory.setItem=setter;
  assert.equal((await storage.getHistoryRecordsAsync()).length,2);
  console.log("PASS • module parsing, templates, mock, range guards, three Word formats, Markdown, ZIP, backup roundtrip (memory stores), quota refusal");
})().catch(e=>{console.error(e);process.exitCode=1});
