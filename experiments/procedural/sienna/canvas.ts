declare const FRAGMENT: string;
const vertex = `#version 300 es
void main(){
 vec2 bits=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(bits*2.-1.,0.,1.);
}`;
function program(gl: WebGL2RenderingContext) {
  const p = gl.createProgram()!;
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const sh = gl.createShader(kind)!;
    gl.shaderSource(sh, source);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh) || "Compile failed");
    gl.attachShader(p, sh);
    gl.deleteShader(sh);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) || "Link failed");
  gl.useProgram(p);
  return ["view", "pose", "speech", "lids", "mood", "clay"].map((n) => gl.getUniformLocation(p, n));
}
function setup(canvas: HTMLCanvasElement, size: number) {
  const context = canvas.getContext("webgl2", {
    antialias: false,
    alpha: false,
    depth: false,
    preserveDrawingBuffer: true,
  });
  if (!context) throw Error("WebGL2 is required");
  const gl = context;
  const [view, pose, speech, lids, mood, clay] = program(gl);
  function resize(n: number) {
    canvas.width = canvas.height = n;
    gl.viewport(0, 0, n, n);
  }
  resize(size);
  function paint(
    t: number,
    turn: number,
    zoom: number,
    w: Record<string, number>,
    roll = 0,
    pitch = 0,
    neutral = false,
  ) {
    gl.uniform1i(clay, +neutral);
    const read = (k: string) => w[k] || 0;
    gl.uniform4f(view, canvas.width, t, turn, zoom);
    gl.uniform4f(
      pose,
      roll,
      pitch,
      read("eyeLookOutLeft") - read("eyeLookInLeft"),
      read("eyeLookUpLeft") - read("eyeLookDownLeft"),
    );
    gl.uniform4f(
      speech,
      read("jawOpen"),
      read("mouthPucker"),
      read("mouthFunnel"),
      read("mouthClose") + 0.83 * read("mouthPressLeft"),
    );
    gl.uniform4f(lids, read("eyeBlinkLeft"), read("browInnerUp"), read("browOuterUpLeft"), read("eyeWideLeft"));
    gl.uniform4f(
      mood,
      read("mouthSmileLeft"),
      read("mouthStretchLeft"),
      read("mouthUpperUpLeft"),
      read("mouthRollLower"),
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return paint;
}
const canvas = document.createElement("canvas");
const paint = setup(canvas, 640);
Object.assign(window, {capture(yaw: number, weights: Record<string,number>, clay: boolean) {
  paint(0, yaw, 1, weights, 0, 0, clay);
  return canvas.toDataURL();
}});
