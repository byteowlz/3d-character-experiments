import {test, expect} from "bun:test";
import {lock} from "./demo";

test("sway stays out of the roots; releasing tips leaves the upper shaft alone",()=>{
  for (const layer of [0,1,2]) {
    expect(lock(0,layer,true,12).p.distanceTo(lock(0,layer,true,-12).p)).toBe(0);
    expect(lock(.75,layer,true).p.distanceTo(lock(.75,layer,false).p)).toBe(0);
    expect(lock(1,layer,true).p.x).toBeGreaterThan(lock(1,layer,false).p.x);
    expect(lock(1,layer,true).width).toBe(0);
  }
});
