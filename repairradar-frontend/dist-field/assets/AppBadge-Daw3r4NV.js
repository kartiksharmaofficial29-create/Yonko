import{j as a}from"./query-vendor-Df0a1ETe.js";import{p as l,af as s,N as i,d,av as h,ae as x,aw as b,ax as A}from"./index-Da2VlY8f.js";import{C as E}from"./circle-check-MyUT7QxG.js";/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const g=[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["circle",{cx:"12",cy:"12",r:"1",key:"41hilf"}]],u=l("circle-dot",g);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const _=[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["line",{x1:"10",x2:"10",y1:"15",y2:"9",key:"c1nkhi"}],["line",{x1:"14",x2:"14",y1:"15",y2:"9",key:"h65svq"}]],p=l("circle-pause",_);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const m=[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["polyline",{points:"12 6 12 12 16 14",key:"68esgv"}]],C=l("clock",m);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const y=[["path",{d:"M12 16h.01",key:"1drbdi"}],["path",{d:"M12 8v4",key:"1got3b"}],["path",{d:"M15.312 2a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586l-4.688-4.688A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2z",key:"1fd625"}]],T=l("octagon-alert",y);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const k=[["path",{d:"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3",key:"wmoenq"}],["path",{d:"M12 9v4",key:"juzpu7"}],["path",{d:"M12 17h.01",key:"p32p05"}]],f=l("triangle-alert",k);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const M=[["path",{d:"M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z",key:"cbrjhi"}]],j=l("wrench",M),D={neutral:"border-[#E2E4DF] bg-[#F4F5F2] text-[#3F4540]",amber:"border-[#DDD8CA] bg-[#FAF9F5] text-[#4A3B22]",green:"border-[#C5DDD1] bg-[#E9F3EE] text-[#1C5D43]",red:"border-[#E4D3D3] bg-[#FCF9F9] text-[#6E2626]"},I={neutral:"border-[#2F3530] bg-[#1D221E] text-[#E5E7E2]",amber:"border-[#4A402D] bg-[#242018] text-[#E2C78E]",green:"border-[#34D399]/35 bg-[#1C5D43]/30 text-[#6EE7B7]",red:"border-[#4A3030] bg-[#241818] text-[#E5A5A5]"};function c({tone:e="neutral",darkSurface:n=!1,className:t,children:r,...o}){return a.jsx("span",{className:d("inline-flex items-center gap-1.5 rounded-[5px] border px-2 py-0.5 text-[11px] font-medium tracking-tight",n?I[e]:D[e],t),...o,children:r})}function B({status:e,darkSurface:n=!1}){const t=i[e]??{label:e,tone:"neutral"},r=e==="resolved"||e==="closed"?E:e==="on_hold"?p:e==="in_progress"?j:e==="under_review"?C:u;return a.jsxs(c,{tone:t.tone,darkSurface:n,children:[a.jsx(r,{className:"h-3 w-3 shrink-0","aria-hidden":"true"}),a.jsx("span",{children:t.label})]})}function v({priority:e,darkSurface:n=!1}){const t=s[e]??{label:e,tone:"neutral"},r=e==="critical"||e==="urgent"?T:e==="high"?f:null;return a.jsxs(c,{tone:t.tone,darkSurface:n,children:[r&&a.jsx(r,{className:"h-3 w-3 shrink-0","aria-hidden":"true"}),a.jsx("span",{children:t.label})]})}function R({category:e,darkSurface:n=!1}){const t=x[e]??{label:e};return a.jsx(c,{tone:"neutral",darkSurface:n,children:a.jsx("span",{children:t.label})})}function w({status:e}){const n=b[e]??{label:e,tone:"neutral"};return a.jsx(c,{tone:n.tone,children:n.label})}function L({criticality:e}){const n=A[e]??{label:e,tone:"neutral"};return a.jsx(c,{tone:n.tone,children:n.label})}function O({availability:e}){const n=h[e]??{label:e,tone:"neutral"};return a.jsx(c,{tone:n.tone,children:n.label})}export{c as A,R as C,w as M,v as P,B as S,f as T,j as W,O as a,L as b};
