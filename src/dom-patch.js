// Keep unchanged artwork and running CSS animations connected across UI updates.
const key=n=>n.nodeType!==1?null:n.getAttribute('data-key')||n.getAttribute('data-guide-key')||(n.tagName==='IMG'?'img:'+n.getAttribute('src'):null);
const compatible=(a,b)=>a.nodeType===b.nodeType&&(a.nodeType!==1||a.tagName===b.tagName)&&key(a)===key(b);
function patchNode(old,fresh){
 if(old.nodeType!==1){if(old.nodeValue!==fresh.nodeValue)old.nodeValue=fresh.nodeValue;return;}
 for(const a of [...old.attributes])if(!fresh.hasAttribute(a.name))old.removeAttribute(a.name);
 for(const a of [...fresh.attributes])if(old.getAttribute(a.name)!==a.value)old.setAttribute(a.name,a.value);
 patchChildren(old,fresh);
}
function patchChildren(parent,fresh){
 const isOwned=n=>n.nodeType===1&&n.hasAttribute('data-transition-owned'),skip=n=>{while(n&&isOwned(n))n=n.nextSibling;return n;};
 const old=[...parent.childNodes].filter(n=>!isOwned(n)),used=new Set(),keyed=new Map(old.filter(n=>key(n)).map(n=>[key(n),n]));let cursor=skip(parent.firstChild);
 for(const desired of [...fresh.childNodes]){
  const k=key(desired);let match=k?keyed.get(k):null;
  if(match&&(!compatible(match,desired)||used.has(match)))match=null;
  if(!match&&!k){if(cursor&&!used.has(cursor)&&compatible(cursor,desired))match=cursor;else match=old.find(n=>!used.has(n)&&!key(n)&&compatible(n,desired));}
  const node=match||desired;
  if(match){used.add(match);patchNode(match,desired);}
  if(node!==cursor)parent.insertBefore(node,cursor);
  cursor=skip(node.nextSibling);
 }
 for(const n of old)if(!used.has(n)&&n.parentNode===parent)n.remove();
}
export function patchHTML(root,html){const template=root.ownerDocument.createElement('template');template.innerHTML=html;patchChildren(root,template.content);}
