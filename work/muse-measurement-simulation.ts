import { writeFileSync } from "node:fs";
import { deriveMeasurement, type MeasurementSnapshot } from "../backend/src/modules/video-measurement/policy";
import { summarizeVideoEvidence, type DeliveryEvidence } from "../backend/src/modules/video-measurement/summary";
const base = (ms: number, closure: MeasurementSnapshot["closure"], error = false): MeasurementSnapshot => ({
 observation_id:"00000000-0000-4000-8000-000000000001", exposure_id:"EXAMPLE",
 revision:1,elapsed_ms:Math.max(ms,1500),visible_ms:Math.max(ms,1500),longest_visible_ms:Math.max(ms,1500),
 intervals: ms ? [{startMs:0,endMs:ms,mediaStartMs:0,mediaEndMs:ms,playbackRate:1,
 visibleFraction:0.8,playing:true,buffering:false,documentVisible:true}] : [],
 events:error?[{sequence:1,kind:"error",at_ms:ms}]:closure==="ended"?[{sequence:1,kind:"ended",at_ms:ms}]:[],
 closure,partial:false,
});
const empty = { profile:0, useful:0, save:0, whatsapp:0 };
const scenarios: {delivery:string;video:string;professional:string;watch:number|null;closure:MeasurementSnapshot["closure"];error?:boolean;results?:Partial<typeof empty>}[] = [
 {delivery:"EXAMPLE-1",video:"VIDEO-A",professional:"PSI-1",watch:10000,closure:"scroll_pass",results:{profile:1,whatsapp:1}},
 {delivery:"EXAMPLE-2",video:"VIDEO-A",professional:"PSI-1",watch:1000,closure:"scroll_pass"},
 {delivery:"EXAMPLE-3",video:"VIDEO-A",professional:"PSI-1",watch:null,closure:null},
 {delivery:"EXAMPLE-4",video:"VIDEO-A",professional:"PSI-1",watch:0,closure:"scroll_pass"},
 {delivery:"EXAMPLE-5",video:"VIDEO-B",professional:"PSI-1",watch:20000,closure:"ended",results:{useful:1,save:1}},
 {delivery:"EXAMPLE-6",video:"VIDEO-B",professional:"PSI-1",watch:3000,closure:"scroll_pass",error:true},
 {delivery:"EXAMPLE-7",video:"VIDEO-C",professional:"PSI-2",watch:5000,closure:"detached"},
 {delivery:"EXAMPLE-8",video:"VIDEO-C",professional:"PSI-2",watch:null,closure:null},
];
const rows: DeliveryEvidence[] = scenarios.map(s=>({
 delivery:s.delivery, video:s.video, professional:s.professional,
 observations:s.watch===null?[]:[{metrics:deriveMeasurement(base(s.watch,s.closure,s.error),20000)}],
 results:{...empty,...s.results},
}));
writeFileSync(process.argv[2],JSON.stringify({
 synthetic_example:true,not_production_evidence:true,policy:"muse-video-v1",
 explanation:"Todos os vídeos do exemplo têm 20 segundos. Ausência de observação não é zero nem pulo.",
 delivery_examples:rows, summary:summarizeVideoEvidence(rows),
},null,2)+"\n");
