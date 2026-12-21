// Private, opt-in Meta Graph API publisher. No token or password is sent to Meta from the browser.
const crypto = require('crypto');
const SITE = 'https://kickpulse-final.vercel.app';
const VERSION = 'v22.0'; // Review against your Meta app's supported Graph API version before production.
const LANGS = new Set(['en','fr','es']);
const json=(res,code,data)=>{res.statusCode=code;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(data));};
const safeEq=(a,b)=>{const x=crypto.createHash('sha256').update(String(a)).digest(),y=crypto.createHash('sha256').update(String(b)).digest();return crypto.timingSafeEqual(x,y);};
async function graph(path,token,params){const u=`https://graph.facebook.com/${VERSION}/${path}`;const body=new URLSearchParams({...params,access_token:token});const r=await fetch(u,{method:'POST',body,signal:AbortSignal.timeout(25000)});const x=await r.json();if(!r.ok||x.error)throw Error(x.error?.message||'Meta API error');return x;}
async function graphGet(path,token){const u=`https://graph.facebook.com/${VERSION}/${path}?`+new URLSearchParams({fields:'status_code',access_token:token});const r=await fetch(u,{signal:AbortSignal.timeout(15000)});const x=await r.json();if(!r.ok||x.error)throw Error(x.error?.message||'Meta status error');return x;}
module.exports=async function handler(req,res){
 if(req.method!=='POST')return json(res,405,{error:'POST required'});
 const origin=req.headers.origin;if(origin&&origin!==SITE&&!/^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin))return json(res,403,{error:'Invalid origin'});
 const secret=process.env.KP_SOCIAL_ADMIN_KEY;
 if(!secret||secret.length<24)return json(res,503,{error:'Publishing not configured: set a strong KP_SOCIAL_ADMIN_KEY in Vercel.'});
 const provided=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');if(!safeEq(provided,secret))return json(res,401,{error:'Unauthorized'});
 let x=req.body;if(typeof x==='string'){try{x=JSON.parse(x)}catch{return json(res,400,{error:'Invalid JSON'})}};
 if(!x||!LANGS.has(x.lang)||typeof x.slug!=='string'||! /^[a-z0-9-]{3,160}$/.test(x.slug)||typeof x.caption!=='string'||x.caption.length<20||x.caption.length>2000||(!x.facebook&&!x.instagram))return json(res,400,{error:'Invalid article or destinations'});
 const expected=`${SITE}/articles/${x.slug}/`;
 if(x.url!==expected)return json(res,400,{error:'Article URL does not match canonical site'});
 let image;try{image=new URL(x.image)}catch{return json(res,400,{error:'Invalid image URL'})}
 if(image.protocol!=='https:'||image.hostname!=='kickpulse-final.vercel.app'||!image.pathname.startsWith('/images/'))return json(res,400,{error:'Hero image must be a public HTTPS image on KickPulse /images/'});
 // Verify the article is publicly accessible before publishing; prevents arbitrary URLs.
 try{const a=await fetch(expected,{method:'GET',signal:AbortSignal.timeout(12000)});if(!a.ok)return json(res,400,{error:'Article is not publicly accessible on the production site'});const html=await a.text();if(!html.includes(x.slug))return json(res,400,{error:'Article verification failed'});}catch{return json(res,502,{error:'Unable to verify the live article'});}
 const results=[];const suffix=x.lang.toUpperCase();
 if(x.facebook){const id=process.env[`KP_FB_${suffix}_PAGE_ID`],token=process.env[`KP_FB_${suffix}_TOKEN`];if(!id||!token){results.push({channel:'Facebook '+suffix,ok:false,error:'Page credentials not configured'})}else{try{const out=await graph(`${encodeURIComponent(id)}/feed`,token,{message:x.caption,link:expected});results.push({channel:'Facebook '+suffix,ok:true,id:out.id,url:`https://www.facebook.com/${encodeURIComponent(out.id)}`})}catch(e){results.push({channel:'Facebook '+suffix,ok:false,error:e.message})}}}
 if(x.instagram){const id=process.env[`KP_IG_${suffix}_ACCOUNT_ID`]||process.env.KP_IG_ACCOUNT_ID,token=process.env[`KP_IG_${suffix}_TOKEN`]||process.env.KP_IG_TOKEN;if(!id||!token){results.push({channel:'Instagram '+suffix,ok:false,error:'Instagram credentials not configured'})}else{try{const created=await graph(`${encodeURIComponent(id)}/media`,token,{image_url:image.href,caption:x.caption});let ready=false;for(let i=0;i<5;i++){const status=await graphGet(created.id,token);if(status.status_code==='FINISHED'){ready=true;break}if(status.status_code==='ERROR'||status.status_code==='EXPIRED')throw Error('Instagram media processing failed');await new Promise(r=>setTimeout(r,1200))}if(!ready)throw Error('Instagram image processing not ready; container may need later publication');const published=await graph(`${encodeURIComponent(id)}/media_publish`,token,{creation_id:created.id});results.push({channel:'Instagram '+suffix,ok:true,id:published.id,url:`https://www.instagram.com/`})}catch(e){results.push({channel:'Instagram '+suffix,ok:false,error:e.message})}}}
 return json(res,results.every(r=>r.ok)?200:207,{message:'Meta publishing request completed. Check each destination status.',results});
};
