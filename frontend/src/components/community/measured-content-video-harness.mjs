import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

export async function buildMeasuredContentVideoHarness({ inline = false } = {}) {
  const root = fileURLToPath(new URL("../../../", import.meta.url));
  const backend = createRequire(path.join(root, "../backend/package.json"));
  const { build } = createRequire(backend.resolve("tsx"))("esbuild");
  // Keep viewer, measured slide, queue, tracker, ready callback and persistent player real.
  // Only host state, transport, raw-media preparation and unrelated panels are isolated.
  const boundaries = {
    "@/api/req/community/feed-flow-transport": `export function sendFeedFlowRequest(path,body,signal,assertCurrent){
      assertCurrent();return new Promise(resolve=>window.requests.push({path,body,signal,resolve}));}`,
    "@/components/privacy/internal-measurement": `export const internalMeasurementConsentScope=()=>window.scope;
      export const hasInternalMeasurementConsent=(expected)=>!!window.scope&&(expected===undefined||expected===window.scope);`,
    "@/components/privacy/measurement-boundary": `import{useSyncExternalStore}from'react';
      export const useMeasurementScope=()=>useSyncExternalStore(fn=>{window.listeners.add(fn);return()=>window.listeners.delete(fn)},()=>window.scope);`,
    "@/components/analytics/storage": `export const VISITOR_ID_KEY='visitor';export function getOrCreateAnalyticsIdentity(){window.identityReads++;return window.identity;}`,
    "@/components/content-preferences/use-learning-generation":
      "export const currentLearningScope=()=> 'initial';",
    "./storage": `export function getOrCreateAnalyticsIdentity(){window.identityReads++;return window.identity;}`,
    "@/api/req/analytics": `export const trackContentVideoWatch=async payload=>{window.watches.push(payload)};
      export const sendContentVideoWatchBeacon=payload=>{window.watches.push(payload)};`,
    "@/components/analytics/distribution-exposure-binding": `import{bindDistributionExposure as bind}from'./src/components/analytics/distribution-exposure-binding';
      export function bindDistributionExposure(video,id,scope){window.bindings.push({video,id,scope});return bind(video,id,scope);}`,
    "@/hooks/cookies/token": "export const getToken=()=>null;export const getBearerToken=getToken;",
    "@/utils/public-asset-sources": "export const getPublicApiSource=()=>new URL(location.origin);",
    "@/utils/media":
      "export const resolvePublicMediaUrl=x=>x;export const isPublicMediaUrl=()=>false;",
    "@/utils/video-thumbnail": "export const createVideoPosterObjectUrl=async()=>null;",
    "@/components/video-captions/transcript": "export const ScopedTranscriptPanel=()=>null;",
    "@/api/callers/video-assets":
      "const refetch=()=>{};export const useVideoAssetPlayback=()=>({data:undefined,error:null,refetch});",
    "@/hooks/video-stream": `export const useVideoPlaybackSource=source=>({source,isStream:false,poster:null,captions:null,isLoading:false,error:null});
      export const useAttachVideoSource=()=>false;`,
    "@/api/req/posts":
      "export const getPostContentVideos=async()=>({data:window.items,next_cursor:null});",
    "@/api/callers/posts":
      "const mutation=()=>({isPending:false,mutate:()=>{throw Error('Unexpected mutation')}});export const useSavePost=mutation;export const useSaveReply=mutation;export const useVotePost=mutation;",
    "@/components/conversion/progressive-conversion-provider":
      "export const useProgressiveConversion=()=>({isAuthenticated:false,requestConversion:()=>{}});",
    "@/hooks/use-lectum-direct-share":
      "export const useLectumDirectShare=()=>({isSharing:false,shareLectumTarget:()=>{}});",
    "@/components/psychologists/psychologist-whatsapp-redirect-button":
      "export const PsychologistWhatsAppRedirectButton=()=>null;export const PsychologistWhatsAppButtonContent=()=>null;export const getPsychologistWhatsappDisplayName=()=>'';",
    "./content-video-author": "export const ContentVideoAuthor=()=>null;",
    "./content-video-header": "export const ContentVideoHeader=()=>null;",
    "./content-video-comments-sheet": "export const ContentVideoCommentsSheet=()=>null;",
    "./content-video-inline-composer": "export const ContentVideoInlineComposer=()=>null;",
    "./content-video-create-post": "export const ContentVideoCreatePost=()=>null;",
    "./presentation-video-slide": "export const PresentationVideoSlide=()=>null;",
    "./content-video-interaction-refresh": `export const useContentVideoDiscussionChanges=()=>{};
      export const isContentVideoInteractionBlocking=()=>false;
      export const useContentVideoInteractionSync=()=>({interactionSync:'idle',refreshAfterSubmit:()=>{},refreshInteractions:()=>{}});`,
    "./content-video-context":
      "export const useContentVideoSource=()=>window.source;export const useContentVideoLauncher=()=>null;export const useContentVideoPost=()=>null;",
    "./use-adaptive-community-feed":
      "export const useAdaptiveCommunityFeed=()=>({active:false,probing:false});",
    "@/components/content-preferences/use-content-exclusions":
      "export const useContentExclusions=()=>({professionalIds:[],communityIds:[]});",
    "./content-video-community-continuation":
      "export const createContentVideoCommunityContinuation=()=>{throw Error('Unexpected continuation')};",
    "next/image": "export default function Image(){return null}",
    "next/link":
      "import React from'react';export default function Link({children,href}){return React.createElement('a',{href},children)}",
  };
  if (inline) delete boundaries["@/hooks/video-stream"];
  const result = await build({
    stdin: {
      resolveDir: root,
      loader: "tsx",
      contents: `
      import React,{useState,useRef}from'react';import{createRoot}from'react-dom/client';import{flushSync}from'react-dom';
      import{QueryClient,QueryClientProvider}from'@tanstack/react-query';
      import{ContentVideoViewer}from'./src/components/community/content-video-viewer';
      import{MeasuredContentVideoSlide}from'./src/components/community/measured-content-video-slide';
      import{ContentVideoPlayerProvider}from'./src/components/community/content-video-player';
      import{CommunityMediaBlock}from'./src/components/community/community-media-frame';
      import{usePostVideoDelivery}from'./src/components/analytics/use-post-video-delivery';
      window.mount=(config={})=>{
        window.scope=config.denied?null:'guest:one';window.listeners=new Set();window.identityReads=0;
        window.identity={visitorId:'visitor',sessionId:'session'};window.requests=[];window.bindings=[];window.watches=[];
        window.passed=[];window.patches=[];window.activeEntries=[];
        window.items=[0,1].map(i=>({id:'video-'+i,post_id:'post',reply_id:i===0&&config.reply?'reply':null,
          media_item_id:'media-'+i,media_url:location.origin+'/media-'+i+'.mp4',title:'Video '+i,content:'',
          author:{id:'professional-'+i,role:i===0?(config.role??'psicologo'):'psicologo',name:'Author',whatsapp_url:null},
          community:{id:'community',slug:'community',name:'Community'},current_user_vote:0,upvotes_count:0,saved:false,replies_count:0,
          ...(i===0&&config.existing?{distribution_exposure_id:config.existing}:{})}));
        const entry=item=>({postId:item.post_id,videoId:item.id,replyId:item.reply_id,mediaUrl:item.media_url,communitySlug:'community',
          ...(item.distribution_exposure_id?{distributionExposureId:item.distribution_exposure_id}:{})});
        window.source={mode:config.feed?'feed':'profile',...(config.feed?{selection:'featured',authoritative:true}:{}),
          entries:items.map(entry),hasNextPage:false,onVideoPassed:id=>window.passed.push(id)};
        window.setScope=value=>flushSync(()=>{window.scope=value;window.listeners.forEach(fn=>fn())});
        window.resolveRequest=(index=0)=>{const request=requests[index],item=items.find(x=>x.post_id===request.body.postId&&x.reply_id===request.body.replyId&&(x.reply_id||x.media_item_id===request.body.mediaId));
          const id='00000000-0000-4000-8000-'+String(index+1).padStart(12,'0');
          request.resolve({status:200,data:{status:'ready',exposureId:id,professionalId:item.author.id,
            postId:item.post_id,replyId:item.reply_id,mediaId:item.reply_id?null:item.media_item_id,mediaUrl:item.media_url}});return id;};
        function Standalone(){const[item,setItem]=useState(items[0]);const closeRef=useRef(null);
          return <ContentVideoPlayerProvider><MeasuredContentVideoSlide item={item} active={config.active!==false} initialTime={config.initialTime??0}
            changedDiscussion={false} createPostOpen={false} closeRef={closeRef} onNext={()=>{}} onPrevious={()=>{}} onClose={()=>{}}
            onNavigate={()=>{}} onCreatePost={()=>{}} onPanelChange={()=>{}} onSeekingChange={()=>{}}
            onInteraction={patch=>{window.patches.push(patch);setItem(old=>({...old,...patch}))}}/></ContentVideoPlayerProvider>}
        function Inline(){const item=items[0];const exposureId=usePostVideoDelivery({professionalId:item.author.id,
          postId:item.post_id,replyId:item.reply_id,mediaId:item.reply_id?null:item.media_item_id,mediaUrl:item.media_url,
          active:item.author.role==='psicologo',existingExposureId:item.distribution_exposure_id});window.inlineReceipt=exposureId;
          return <CommunityMediaBlock alt="Inline video" mediaType="video" mediaUrl={item.media_url}
            variant={config.reply?'reply':'detail'} enableCommunityAutoplay={config.autoplay!==false}
            analyticsTarget={{targetId:item.reply_id??item.post_id,targetType:item.reply_id?'reply':'post',
              videoUrl:item.media_url,distributionExposureId:exposureId}}/>;}
        const root=createRoot(document.getElementById('root'));window.unmount=()=>flushSync(()=>root.unmount());
        flushSync(()=>root.render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}>
          {config.inline?<Inline/>:config.standalone?<Standalone/>:<ContentVideoViewer initial={entry(items[0])} initialTime={config.initialTime??0} onClose={()=>{}} onNavigate={()=>{}}
            onActiveVideo={entry=>window.activeEntries.push(entry)}/>}</QueryClientProvider>));
      };`,
    },
    bundle: true,
    write: false,
    outdir: "harness",
    platform: "browser",
    format: "iife",
    jsx: "automatic",
    alias: { "@": path.join(root, "src") },
    define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" },
    plugins: [
      {
        name: "measured-video-boundaries",
        setup(builder) {
          builder.onResolve({ filter: /.*/ }, (args) =>
            args.path in boundaries ? { path: args.path, namespace: "host" } : undefined,
          );
          builder.onLoad({ filter: /.*/, namespace: "host" }, (args) => ({
            contents: boundaries[args.path],
            loader: "js",
            resolveDir: root,
          }));
        },
      },
    ],
  });
  return {
    script: result.outputFiles.find((file) => file.path.endsWith(".js")).text,
    css: result.outputFiles.find((file) => file.path.endsWith(".css"))?.text ?? "",
  };
}
