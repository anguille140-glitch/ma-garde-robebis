// IA gratuite sur le téléphone : le modèle de mode Marqo FashionSigLIP (partie vision) transforme
// une photo en « empreinte » ; l'appli la compare aux descriptions de vêtements (ai-labels.json).
import {env,AutoProcessor,SiglipVisionModel,RawImage} from "./vendor/transformers.min.js";
env.allowLocalModels=false;
env.backends.onnx.wasm.wasmPaths=new URL("./vendor/ort/",self.location).href;
env.backends.onnx.wasm.numThreads=1;
const ID="Marqo/marqo-fashionSigLIP";
let ready=null;
const load=()=>ready||(ready=(async()=>{
  const progress_callback=p=>postMessage({type:"progress",p:{status:p.status,file:p.file,loaded:p.loaded,total:p.total}});
  const proc=await AutoProcessor.from_pretrained(ID,{progress_callback});
  const vm=await SiglipVisionModel.from_pretrained(ID,{dtype:"q4",device:"wasm",progress_callback});
  return {proc,vm};
})().catch(e=>{ready=null;throw e}));
onmessage=async e=>{
  const m=e.data;
  try{
    if(m.type==="load"){await load();postMessage({type:"ready"})}
    else if(m.type==="embed"){
      const {proc,vm}=await load();
      const img=await RawImage.fromBlob(m.blob);
      const o=await vm(await proc(img));
      const t=o.image_embeds||Object.values(o)[0];
      const v=Array.from(t.data),n=Math.hypot(...v)||1;
      postMessage({type:"emb",id:m.id,emb:v.map(x=>x/n)});
    }
  }catch(err){postMessage({type:"error",id:m.id,msg:String(err&&err.message||err)})}
};
