"use client";
import {useEffect,useRef,useState} from "react";
import {Files,NotebookTabs,FileDown} from "lucide-react";

const TOUR_KEY="proddoc-ai-tour-completed";
const steps=[
  {icon:Files,title:"先选一个功能模块",body:"填写产品名和模块名，或用示例快速填充。可识别的文件放在参考材料，供自己查看的图片放在对照截图。"},
  {icon:NotebookTabs,title:"确定文档的写法",body:"选一个模板，或从已有说明书提取结构。在设置里调整写给谁看、写多详细以及生成方式。"},
  {icon:FileDown,title:"检查正文，再交付",body:"打开全文编辑，选中要修改的句子。确认建议后再替换。可以将当前稿保存到历史，或直接导出 Word。"}
];

export function isTourCompleted(){
  try{return localStorage.getItem(TOUR_KEY)==="true"}catch{return false}
}
export function TourOverlay({onFinish}:{onFinish:()=>void}){
  const [index,setIndex]=useState(0);
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{ref.current?.showModal()},[]);
  const {icon:Icon,title,body}=steps[index];
  function finish(){
    try{localStorage.setItem(TOUR_KEY,"true")}catch{/* 本次仍可跳过 */}
    ref.current?.close();
    onFinish();
  }
  return <dialog ref={ref} className="pd-modal" aria-label="新手引导" onCancel={finish}>
    <Icon size={32} color="var(--action)" aria-hidden/>
    <div aria-live="polite">
      <p>工作台指南　{index+1} / {steps.length}</p>
      <h2>{title}</h2><p>{body}</p>
    </div>
    <div className="pd-actions">
      <button className="pd-btn primary" onClick={()=>index===steps.length-1?finish():setIndex(index+1)}>{index===steps.length-1?"开始写作":"下一步"}</button>
      {index>0&&<button onClick={()=>setIndex(index-1)}>上一步</button>}
      <button onClick={finish}>跳过引导</button>
    </div>
  </dialog>
}
