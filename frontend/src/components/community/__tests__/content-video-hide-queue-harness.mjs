import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

export async function buildHideQueueHarness() {
  const root = fileURLToPath(new URL("../../../../", import.meta.url));
  const backend = createRequire(path.join(root, "../backend/package.json"));
  const { build } = createRequire(backend.resolve("tsx"))("esbuild");
  // Only host identity, consent and HTTP origin are supplied; preferences, flow,
  // source, queue and API response parsing are production implementations.
  const boundaries = {
    "@/hooks/redux":
      "export const useAppSelector=fn=>fn({user:{id:window.fixture.account,role:'paciente'}});",
    "@/hooks/cookies/token":
      "export const getToken=()=>window.fixture.token;export const getBearerToken=getToken;",
    "@/hooks/cookies/signout":
      "export const signOut=async()=>{throw Error('Unexpected signout');};",
    "@/hooks/use-auth-token-presence": "export const useAuthTokenPresence=()=>true;",
    "@/store": "export const store={getState:()=>({user:{id:window.fixture.account}})};",
    "@/utils/fingerprint": "export const fingerprint=async()=>window.fixture.device;",
    "@/utils/public-asset-sources":
      "export * from './src/utils/public-asset-sources';export const getPublicApiSource=()=>new URL(location.origin);",
    "@/components/analytics/storage":
      "export const VISITOR_ID_KEY='lectum:analytics:visitor-id';export const getOrCreateAnalyticsIdentity=()=>({visitorId:window.fixture.visitorId,sessionId:window.fixture.sessionId});",
    "@/components/privacy/internal-measurement":
      "export const internalMeasurementConsentScope=()=> 'task486-consented';export const hasInternalMeasurementConsent=()=>true;",
    "@/components/privacy/measurement-boundary":
      "export const useMeasurementScope=()=> 'task486-consented';",
    "@/api":
      "import axios from 'axios';export default axios.create({baseURL:location.origin,headers:{Authorization:'Bearer '+window.fixture.token,'x-device':window.fixture.device}});",
    "@/api/req/community":
      "export const getCommunities=async()=>{throw Error('Unexpected non-authoritative catalog');};export const getCommunityPosts=getCommunities;",
  };
  const result = await build({
    stdin: {
      resolveDir: root,
      loader: "tsx",
      contents: `
      import React,{useState} from 'react';import{createRoot}from'react-dom/client';
      import{QueryClient,QueryClientProvider}from'@tanstack/react-query';import{Toaster}from'sonner';
      import{ContentVideoHeader}from'./src/components/community/content-video-header';
      import{useContentVideoQueue}from'./src/components/community/use-content-video-queue';
      import{useDiscussionVideoSource}from'./src/components/community/use-discussion-video-source';
      import{useAdaptiveCommunityFeed}from'./src/components/community/use-adaptive-community-feed';
      import{useContentExclusions}from'./src/components/content-preferences/use-content-exclusions';
      import{feedDeliveryEntries}from'./src/components/community/content-video-feed-selection';
      import{currentFeedOwner}from'./src/api/req/community/feed-flow';
      const config=window.fixture;
      sessionStorage.setItem('lectum.feed-flow:'+currentFeedOwner()+':'+JSON.stringify(config.context),config.stateId);
      const initial=config.mode==='direct'?config.directEntry:feedDeliveryEntries(config.batch.videos)[0];
      function App(){
        const [open,setOpen]=useState(false);
        const exclusions=useContentExclusions(true);
        const feed=useAdaptiveCommunityFeed(config.mode!=='direct',config.context.communitySlug,exclusions);
        const feedSource={mode:'feed',selection:'featured',authoritative:true,pending:feed.probing,revision:feed.revision,
          entries:feedDeliveryEntries(feed.videos),hasNextPage:feed.hasNext,onLoadMore:feed.loadMore};
        const source=useDiscussionVideoSource(initial,config.mode==='direct'?null:feedSource);
        const queue=useContentVideoQueue(initial,source);
        const item=queue.items[queue.index];
        window.state={items:queue.items,index:queue.index,source,exclusions,error:queue.error,loading:queue.loading,open};
        window.select=queue.select;
        return <><ContentVideoHeader disabled={false} contextAvailable={false} contextOpen={false} contextChanged={false}
          onBack={()=>{}} onToggleContext={()=>{}} onCreate={()=>{}}
          preferenceContext={item?{professionalId:item.author.id,...(item.post_id===null?{}:{communityId:item.community.id})}:undefined}
          preferencesOpen={open} onPreferencesChange={setOpen}/>
          <output style={{display:'block',marginTop:100}}>{item?.post_id===null?'Presentation':item?.reply_id?'Explicit reply':'Post'}: {item?.author.name}</output>
          <Toaster/></>;
      }
      document.querySelector('dialog').showModal();
      createRoot(document.getElementById('root')).render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><App/></QueryClientProvider>);
    `,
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
        name: "isolated-host",
        setup(builder) {
          builder.onResolve({ filter: /^@\// }, (args) =>
            boundaries[args.path] ? { path: args.path, namespace: "host" } : undefined,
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
