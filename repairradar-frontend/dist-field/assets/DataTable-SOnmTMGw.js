import{j as r}from"./query-vendor-Df0a1ETe.js";import{z as o,a9 as j,g as n}from"./index-Wh4ZIsk4.js";import{E as N}from"./EmptyState-DDgc7RHa.js";import{E as k}from"./AppSelect-BVhxbdB5.js";/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const w=[["path",{d:"M12 5v14",key:"s699le"}],["path",{d:"m19 12-7 7-7-7",key:"1idqje"}]],g=o("arrow-down",w);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const D=[["path",{d:"m21 16-4 4-4-4",key:"f6ql7i"}],["path",{d:"M17 20V4",key:"1ejh1v"}],["path",{d:"m3 8 4-4 4 4",key:"11wl7u"}],["path",{d:"M7 4v16",key:"1glfcx"}]],F=o("arrow-up-down",D);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const E=[["path",{d:"m5 12 7-7 7 7",key:"hav0vg"}],["path",{d:"M12 19V5",key:"x0mq9r"}]],_=o("arrow-up",E);function K({data:c,columns:i,rowKey:l,onRowClick:s,isLoading:m,error:p,onRetry:x,emptyTitle:h="No records found",emptyDescription:b,emptyAction:u,sortValue:d,onSortChange:a}){if(m)return r.jsx(j,{rows:6,cols:Math.min(i.length,7)});if(p)return r.jsx(k,{message:p,onRetry:x});if(c.length===0)return r.jsx(N,{title:h,description:b,action:u});const y=e=>{if(!e.sortable||!a)return;const t=e.sortKey??e.key;d===t?a(`-${t}`):d===`-${t}`?a(t):a(`-${t}`)};return r.jsx("div",{className:"overflow-hidden rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]",children:r.jsx("div",{className:"overflow-x-auto",children:r.jsxs("table",{className:"w-full border-collapse text-left text-sm",children:[r.jsx("thead",{children:r.jsx("tr",{className:"border-b border-[var(--border-subtle)] bg-[#F8F8F6]",children:i.map(e=>{const t=e.sortKey??e.key,f=d===t,v=d===`-${t}`;return r.jsx("th",{scope:"col",className:n("px-4 py-3 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)] whitespace-nowrap",e.headerClassName),children:e.sortable&&a?r.jsxs("button",{type:"button",onClick:()=>y(e),className:"inline-flex items-center gap-1.5 hover:text-[var(--text-primary)]",children:[r.jsx("span",{children:e.header}),f?r.jsx(_,{className:"h-3 w-3 text-[#1C5D43]","aria-hidden":"true"}):v?r.jsx(g,{className:"h-3 w-3 text-[#1C5D43]","aria-hidden":"true"}):r.jsx(F,{className:"h-3 w-3 opacity-50","aria-hidden":"true"})]}):e.header},e.key)})})}),r.jsx("tbody",{className:"divide-y divide-[var(--border-subtle)]",children:c.map(e=>r.jsx("tr",{onClick:s?()=>s(e):void 0,tabIndex:s?0:void 0,onKeyDown:s?t=>{(t.key==="Enter"||t.key===" ")&&(t.preventDefault(),s(e))}:void 0,className:n("transition-colors duration-100",s&&"cursor-pointer hover:bg-[#F8F8F6] focus-visible:bg-[#F8F8F6]"),children:i.map(t=>r.jsx("td",{className:n("px-4 py-3.5 align-middle",t.className),children:t.render(e)},t.key))},l(e)))})]})})})}export{K as D};
