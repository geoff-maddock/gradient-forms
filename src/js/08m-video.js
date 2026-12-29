/* Starter scenes for your own footage (02v-video.js). The first four run on the film leader until a clip is
   dropped on them, and the street shows its own posters. */
const videoScenes = () => {
  const top = (vis, preset, p = {}, o = {}) => ({vis, preset, ...BOTTOM, p, ...o});
  return [
    {name:'Your video, datamoshed', aspect:1.7778, layers:[top('video', 0), top('fxSmear', 0, {least:60, hang:1.2, still:.8, block:24, push:1})]},
    {name:'Your video in pattern ink', aspect:1.7778, layers:[top('video', 0, {contrast:1.3}), top('fxPatternInk', 0)]},
    {name:'Your video in a kaleidoscope', aspect:1, layers:[top('video', 0), top('fxKaleido', 0)]},
    {name:'Your video in six inks', aspect:1.7778, layers:[top('video', 0), top('fxInk', 0)]},
    {name:'Your video on the city’s screens', aspect:1, layers:[top('crossing', 0, {yours:.7})]},
  ];
};
