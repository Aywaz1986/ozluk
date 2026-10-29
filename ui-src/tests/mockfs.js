(()=>{
class MF{constructor(n){this.kind="file";this.name=n;this.data=new Uint8Array(0);this.mod=Date.now()}
 async getFile(){const d=this.data,m=this.mod;return new File([d],this.name,{lastModified:m})}
 async createWritable(){const me=this;let buf=[];return{async write(x){buf.push(typeof x==="string"?new TextEncoder().encode(x):x instanceof Blob?new Uint8Array(await x.arrayBuffer()):new Uint8Array(x.buffer?x.buffer.slice(x.byteOffset,x.byteOffset+x.byteLength):x))},async close(){let n=buf.reduce((a,b)=>a+b.length,0),o=new Uint8Array(n),p=0;for(const b of buf){o.set(b,p);p+=b.length}me.data=o;me.mod=Date.now()},async truncate(){},async abort(){}}}
 async isSameEntry(o){return o===this}}
class MD{constructor(n){this.kind="directory";this.name=n;this.m=new Map()}
 async getDirectoryHandle(n,o={}){let e=this.m.get(n);if(!e){if(!o.create){const x=new Error("nf");x.name="NotFoundError";throw x}e=new MD(n);this.m.set(n,e)}return e}
 async getFileHandle(n,o={}){let e=this.m.get(n);if(!e){if(!o.create){const x=new Error("nf");x.name="NotFoundError";throw x}e=new MF(n);this.m.set(n,e)}return e}
 async removeEntry(n){if(!this.m.delete(n)){const x=new Error("nf");x.name="NotFoundError";throw x}}
 async *entries(){for(const [k,v] of this.m)yield[k,v]}
 async queryPermission(){return"granted"} async requestPermission(){return"granted"} async isSameEntry(o){return o===this}}
window.MockDir=MD;
})();
