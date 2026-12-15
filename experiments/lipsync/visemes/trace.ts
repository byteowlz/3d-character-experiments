// Synthetic /a m a/ with a loudness floor: the track must still close the lips.
import {FaceDriver} from "./face-driver.ts";
import {emptyVisemes} from "./audio-follower.ts";
const driver = new FaceDriver();
driver.track = {startAt:0, events:[
  {t:.2, v:"aa", d:.18}, {t:.38, v:"PP", d:.08}, {t:.46, v:"aa", d:.18}
]};
const audio = {level:.6, bands:[], visemes:emptyVisemes(), speaking:true};
console.log("seconds,jawOpen,mouthPressLeft");
for (let frame=0; frame<48; frame++) {
  const t = frame/60;
  driver.update({core:"speaking", stateAge:t, level:.6, inputLevel:0, audio, emote:null,
    emoteAmount:0, attached:true, clock:t, follower:{frameAt:()=>audio}},t,1/60);
  console.log([t,driver.weights.jawOpen,driver.weights.mouthPressLeft].map(x=>x.toFixed(4)).join(","));
}
