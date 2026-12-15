export type CommandCue = "key" | "success" | "error";

type Resonance = readonly [frequency: number, decay: number, volume: number];
type Strike = {
  offset: number;
  resonances: Resonance[];
  noise?: { cutoff: number; decay: number; volume: number };
};

const cues: Record<CommandCue, { duration: number; strikes: Strike[] }> = {
  key: {
    duration: .052,
    strikes: [{
      offset: 0,
      resonances: [[429, .010, .105], [735, .006, .056]],
      noise: { cutoff: 1450, decay: .004, volume: .047 },
    }],
  },
  success: {
    duration: .34,
    strikes: [
      { offset: 0, resonances: [[587.33, .084, .081], [1174.66, .067, .038], [1888, .033, .024]] },
      { offset: .023, resonances: [[880, .094, .061], [1760, .054, .028], [2535, .029, .016]] },
    ],
  },
  error: {
    duration: .192,
    strikes: [
      {
        offset: 0,
        resonances: [[236, .023, .11], [386, .009, .041]],
        noise: { cutoff: 920, decay: .009, volume: .078 },
      },
      {
        offset: .068,
        resonances: [[168, .027, .087], [290, .011, .036]],
        noise: { cutoff: 740, decay: .008, volume: .074 },
      },
    ],
  },
};

function renderCue(context: AudioContext, cue: CommandCue) {
  const { duration, strikes } = cues[cue];
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(duration * rate), rate);
  const samples = buffer.getChannelData(0);
  let seed = 193;

  for (const { offset, resonances, noise } of strikes) {
    const first = Math.round(offset * rate);
    const filter = noise ? 1 - Math.exp(-2 * Math.PI * noise.cutoff / rate) : 0;
    let filteredNoise = 0;

    for (let index = first; index < samples.length; index++) {
      const time = (index - first) / rate;
      const attack = Math.min(1, time / .0014);
      const tail = Math.min(1, (samples.length - 1 - index) / (rate * .012));
      let sample = 0;
      for (const [frequency, decay, volume] of resonances) {
        sample += Math.sin(2 * Math.PI * frequency * time) * Math.exp(-time / decay) * volume;
      }
      if (noise) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const white = seed / 0x80000000 - 1;
        filteredNoise += filter * (white - filteredNoise);
        sample += filteredNoise * Math.exp(-time / noise.decay) * noise.volume;
      }
      samples[index] += sample * attack * tail;
    }
  }
  return buffer;
}

export function createCommandPlayer() {
  const context = new AudioContext();
  const buffers = new Map<CommandCue, AudioBuffer>();

  function play(cue: CommandCue) {
    let buffer = buffers.get(cue);
    if (!buffer) {
      buffer = renderCue(context, cue);
      buffers.set(cue, buffer);
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.start();
  }

  return { context, play };
}
