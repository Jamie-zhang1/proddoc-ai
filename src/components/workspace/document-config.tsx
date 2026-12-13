"use client";
import Link from "next/link";
import {detailLevels,documentTypes,outputStyles} from "@/lib/mock-data";
import {modeLabels,modes} from "@/lib/workflow";
import {detachTemplate} from "@/lib/storage";
import type {PanelProps} from "./module-selector";

export function DocumentConfig({draft:d,update}:PanelProps){
  return <>
    <h2>输出设置</h2>
    <div className="pd-template"><small>当前模板</small><strong>{d.activeTemplateName||"未启用"}</strong>
      <Link className="pd-link" href="/templates">选择模板</Link>
      {d.activeTemplateId&&<button className="pd-link" onClick={()=>{
        detachTemplate();update({activeTemplateId:undefined,activeTemplateName:undefined,activeTemplateStructure:undefined,customTemplate:undefined});
      }}>解除关联</button>}
    </div>
    {([["documentType","文档类型",documentTypes],["detailLevel","详细程度",detailLevels],["outputStyle","输出风格",outputStyles]] as const).map(([key,name,choices])=>
      <label key={key}>{name}<select value={d[key]} onChange={e=>update({[key]:e.target.value})}>{choices.map(v=><option key={v}>{v}</option>)}</select></label>)}
    <details><summary>关键词与写作要求</summary>
      {([["keywords","功能关键词"],["referenceWriting","参考写法"],["specialRequirements","特别要求"]] as const).map(([key,name])=>
        <label key={key}>{name}<textarea rows={3} maxLength={key==="keywords"?500:1000} value={d[key]} onChange={e=>update({[key]:e.target.value})}/></label>)}
    </details>
    <h3>生成模式</h3>
    {modes.map(m=><label className="pd-radio" key={m}><input type="radio" name="mode" checked={m===d.generationMode} onChange={()=>update({generationMode:m})}/>{modeLabels[m]}</label>)}
    <p>{d.generationMode==="prompt"?"复制提示词交给其他工具，再粘贴正文。":d.generationMode==="api"?"提交当前模块与已解析材料，调用已配置的模型。":"用本地规则生成示例，不会请求模型。"}</p>
    <Link href="/settings" className="pd-link">检查模型配置</Link>
  </>
}