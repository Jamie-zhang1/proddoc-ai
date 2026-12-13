import type { CSSProperties } from "react";
import Link from "next/link";

const paperTypes=["brief","photo","ticket","review","chart","memo","file","stamp","outline","strip","swatches","pencil"] as const;
type Kind=typeof paperTypes[number];
const labels=["参考材料","对照截图","操作手册","检查文档","数据看板","内容备注","材料文件夹","说明书模板","目录结构","文档版本","输出设置","修改正文"];
const urls=["/workspace#materials","/workspace#screenshots","/templates","/workspace#preview","/workspace#materials","/workspace#settings","/workspace#materials","/templates","/templates","/history","/workspace#settings","/workspace#preview"];

export function PaperArt({kind}:{kind:Kind}){
  const ink="#30302d";
  const art={
    brief:<>
      <path d="M17 5h116v108l-6 -4 -5 4 -6 -4 -6 4 -6 -4 -6 4 -6 -4 -6 4 -6 -4 -6 4 -6 -4 -6 4 -6 -4 -6 4 -6 -4 -6 4 -6 -4 -6 4 -6 -4 -3 4Z" fill="#fffef7" stroke="#c4c1b8"/>
      <path d="M22 41h106M22 62h105M22 83h105" stroke="#c1dafb"/>
      <path d="M35 6v103" stroke="#edb3aa"/>
      <text x="42" y="34" fontSize="16" fontWeight="700">参考材料</text>
      <path d="M43 55h71M43 76h50M43 96h65" stroke="#868783" strokeWidth="3"/>
      <path d="M75 74h32" stroke="#fdcd4f" strokeWidth="10" opacity=".65"/>
      <path d="M99 18v12a6 6 0 0 0 12 0V10a8 8 0 0 0-16 0v18" stroke="#345578" strokeWidth="2.6" fill="none"/>
    </>,
    photo:<>
      <path fill="white" d="M6 5h138v110H6z" stroke="#ccc7ba"/>
      <path fill="#b1d7fd" d="M13 12h124v77H13z"/>
      <circle cx="98" cy="34" r="13" fill="#fff6c8"/>
      <path d="M13 59 42 33 97 89H13" fill="#6b99cb"/>
      <path d="M13 89 59 68 84 57 104 64 137 44V89" fill="#336452"/>
      <path d="M13 77Q62 59 137 84V89H13" fill="#9cc69e"/>
      <path d="M50 0h51l-3 6 4 7 -3 8H49l3 -6 -4 -5Z" opacity=".85" fill="#ffe69c"/>
      <text fontSize="11" x="75" y="106" textAnchor="middle" letterSpacing="2">对照截图</text>
    </>,
    ticket:<>
      <path d="M4 26h142v26a8 8 0 0 0 0 16v26H4V68a8 8 0 0 0 0-16Z" fill="#a5d9c4" stroke="#428d75"/>
      <path d="M108 27v66" stroke="#34705e" strokeDasharray="4 4"/>
      <g fill="#144937"><text x="17" y="48" fontFamily="monospace" fontSize="10">MANUAL</text><text x="17" y="76" fontSize="19" fontWeight="700">操作手册</text></g>
      {Array.from({length:11},(_,i)=><path key={i} d={"M116 "+(38+4*i)+"h19"} stroke="#284c3d" strokeWidth={i%3?1:3}/>)}
    </>,
    review:<>
      <rect x="18" y="8" width="115" height="104" fill="#ffdf9a"/>
      <text x="30" y="33" fontSize="17" fontFamily="KaiTi,serif">发布之前</text>
      {["核对入口","更新截图","检查导出"].map((s,i)=><g key={s} transform={"translate(29 "+(44+22*i)+")"}>
        <rect width="13" height="13" fill="none" stroke="#6e5939"/><text x="21" y="12" fontSize="13">{s}</text>
        {i<2&&<path d="m0 4 6 6L19 -4" stroke="#105da3" strokeWidth="2.4" fill="none"/>}
      </g>)}
    </>,
    chart:<>
      <rect x="5" y="12" width="140" height="96" rx="3" fill="white" stroke="#c6c3b9"/>
      <rect x="5" y="12" width="140" height="14" rx="3" fill="#c5d9ed"/>
      {[0,1,2].map(i=><circle key={i} cx={14+i*8} cy="19" r="2" fill="#5d7caa"/>)}
      <path d="M16 46h118M16 64h118M16 82h118" stroke="#e8e8e9"/>
      <path d="M17 93V80L44 62 68 71 95 42 109 52 135 31V93" fill="#dce8ff"/>
      <path d="M17 80L44 62 68 71 95 42 109 52 135 31" stroke="#2164ba" strokeWidth="3" fill="none"/>
      <circle cx="95" cy="42" r="4" fill="#2164ba"/>
    </>,
    memo:<>
      <path d="M12 14h126v67l-24 25H12Z" fill="#ffd5e4"/>
      <path d="M114 106V81h24" fill="#e898b5"/>
      <path d="M46 9h55v15H46" fill="#f3b39b" opacity=".7"/>
      <text x="26" y="62" fontSize="21" fontWeight="600" fontFamily="KaiTi,serif">补一张图！</text>
      <path d="M24 73q60 -6 85 -2L51 78" stroke="#b24142" strokeWidth="2" fill="none"/>
    </>,
    file:<>
      <path d="M6 26q0-9 8-9h48l10 11h62q8 0 8 9v67H6Z" fill="#dba643"/>
      <path d="M18 32h110v56H18Z" fill="#fff5ed"/>
      <path d="M10 44Q10 38 17 38H138Q146 38 145 46L138 104H5Z" fill="#ffda80" stroke="#daa83e"/>
      <rect x="22" y="57" width="72" height="24" fill="#fff8e8"/>
      <text x="31" y="74" fontSize="14">项目资料</text>
    </>,
    stamp:<>
      <path d={Array.from({length:48},(_,i)=>{const r=i%2?47:56;return (i?"L":"M")+(75+Math.cos(i*Math.PI/24)*r)+" "+(60+Math.sin(i*Math.PI/24)*r)}).join("")+"Z"} fill="#f9b89e"/>
      <circle cx="75" cy="60" r="40" stroke="#944328" strokeDasharray="2 2" fill="none"/>
      <g textAnchor="middle" fill="#7a381f"><text x="75" y="54" fontSize="13">说明书</text><text x="75" y="76" fontSize="20" fontWeight="700">模板</text></g>
    </>,
    outline:<>
      <path d="M25 4h81l20 21v90H25Z" fill="#faffff" stroke="#b7bab9"/>
      <path d="M106 4v21h20" fill="#b9cdee"/>
      <text x="39" y="33" fontSize="16" fontWeight="700">目录</text>
      {[0,1,2].map(i=><g key={i} transform={"translate(39 "+(53+i*20)+")"}><text fontSize="12" fill="#2863ae">0{i+1}</text><path d="M20 -4h47" stroke="#aaaaa6" strokeWidth="3"/></g>)}
    </>,
    strip:<>
      <path d="M7 38H143L135 49 142 62 134 72 139 82H9L16 71 6 58 13 49Z" fill="#c8c3fb"/>
      <text x="75" y="66" fontSize="17" textAnchor="middle" fontFamily="Consolas,monospace">Draft v1.0</text>
    </>,
    swatches:<>
      {["#aad2ff","#febdae","#ffdb73"].map((c,i)=><g key={c} transform={"rotate("+(i*28-25)+" 46 89)"}><rect x="32" y="7" width="36" height="98" fill="#fff" stroke="#d6d2c1"/><path d="M36 11h28v63H36Z" fill={c}/></g>)}
      <circle cx="46" cy="89" r="4" fill={ink}/>
    </>,
    pencil:<g transform="rotate(-33 75 60)"><rect x="20" y="48" width="122" height="23" rx="5" fill="#ffc74e"/>
      <path d="M20 59h105v12H20Z" fill="#e6a536"/><path d="M20 48L0 60l20 11Z" fill="#ecbc92"/><path d="M7 56l-7 4 7 4Z" fill={ink}/>
      <path d="M125 48h17v23h-17Z" fill="#ff927e"/><path d="M114 48h11v23h-11Z" fill="#a7a9aa"/></g>
  };
  return <svg viewBox="0 0 150 120" fill={ink} xmlns="http://www.w3.org/2000/svg" aria-hidden="true" data-kind={kind}>{art[kind]}</svg>
}

export function PaperCloud(){
  return <nav aria-label="从材料开始" className="paper-cloud">
    {paperTypes.map((kind,i)=><Link key={kind} href={urls[i]} className={"scrap "+kind} aria-label={labels[i]} style={{"--i":i} as CSSProperties}><PaperArt kind={kind}/></Link>)}
  </nav>
}
