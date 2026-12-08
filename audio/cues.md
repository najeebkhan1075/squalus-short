# USS Squalus - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed by `mix.py`.
Voice = `voice/voice.wav`, gain only (no EQ, no compression, no pitch).

## Files
| file | content |
|---|---|
| `mix.wav` | final mix, 48 kHz, stereo, 24-bit, 3,155,294 samples = 65.735 s |
| `stem_voice.wav` / `stem_music.wav` / `stem_sfx.wav` | stems at mix gain (they sum to the mix before the master limiter) |

## Master loudness (own BS.1770-4 meter)
- Integrated **-14.0 LUFS**, true peak **-1.2 dBTP**, LRA 3.1 LU, max momentary -7.6 LUFS, max short-term -11.3 LUFS
- Stems: voice -13.3 LUFS, music -24.4 LUFS, sfx -32.6 LUFS (voice gain +6.32 dB, same gain on every stem)
- Master limiter (4x oversampled look-ahead, ceiling -1.2 dBTP): max gain reduction 6.14 dB, active (>0.1 dB) on 22.32 % of samples, >0.5 dB on 11.80 %

ffmpeg ebur128 cross-check:
```
Summary:
  Integrated loudness:
    I:         -14.0 LUFS
    Threshold: -24.3 LUFS
  Loudness range:
    LRA:         3.1 LU
    Threshold: -34.3 LUFS
    LRA low:   -15.7 LUFS
    LRA high:  -12.6 LUFS
  True peak:
    Peak:       -1.2 dBFS
```

## Voice on top: per-section loudness (LUFS, integrated per stem, at mix gain)
bed = music + sfx. margin = voice - bed (integrated over the section). speech median / p10 = median and 10th percentile of the 400 ms momentary margin (voice - bed) over windows centred on spoken words.

| section (shots) | time s | voice | music | sfx | bed | margin LU | speech median LU | speech p10 LU |
|---|---|---|---|---|---|---|---|---|
| hook | 0.00-4.07 | -11.9 | -21.5 | -35.7 | -21.4 | 9.5 | 8.0 | 2.8 |
| setting | 4.07-12.72 | -12.1 | -22.6 | -29.9 | -21.9 | 9.8 | 7.9 | 4.3 |
| action | 12.72-14.25 | -12.6 | -22.6 | -29.3 | -21.7 | 9.2 | 9.6 | 6.7 |
| burst (dropout) | 14.25-18.48 | -15.3 | -44.5 | -31.0 | -31.0 | 15.7 | 14.3 | 10.0 |
| return | 18.48-42.91 | -13.2 | -25.2 | -36.7 | -25.2 | 12.0 | 13.6 | 6.0 |
| bowl | 42.91-58.34 | -14.3 | -26.1 | -32.2 | -25.5 | 11.1 | 11.1 | 6.4 |
| consequence | 58.34-60.82 | -12.9 | -23.5 | -32.7 | -23.0 | 10.1 | 9.5 | 2.3 |
| callback | 60.82-65.74 | -14.3 | -25.5 | -37.4 | -25.2 | 10.9 | 9.0 | 5.1 |

## Music map (original march, Bb major, 120 bpm: quarter note = footfall)
Music target per section, LU under the voice (after a -3 dB speech duck keyed from words.json): hook -9.5, setting -10.5, action -10.0, return -12.0, bowl -11.5, consequence -10.5, callback -11.0. Applied section gains (dB): hook -10.8, setting -7.8, action -11.0, return -7.8, bowl -9.9, consequence -6.8, callback -11.3, dropout -11.0.

Rides (music only, dB): 3.55-4.05 s -3.0, 51.20-51.65 s -4.0, 64.90-65.40 s -3.0 - so quiet sentence-final words stay on top and the band blooms in the gaps after them.

| time s | frame | music |
|---|---|---|
| 0.00 | 0 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; snare fill 3.0-3.95 under 'thirty-three men climbed out.' |
| 4.45 | 134 | setting: theme A1-A2 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) |
| 8.40 | 252 | full band: theme A3-A4 (cymbal) under eighteen safe dives, routine |
| 12.45 | 374 | action march: the next dive, then Falcon lowering and divers docking (theme repeats) |
| 13.30 | 399 | action: snare roll crescendo into the dead stop on the valve failure |
| 14.25 | 428 | DEAD STOP on the valve failure - music silent through the loss, respectful |
| 18.70 | 561 | warm return: pad Bb - Eb/Bb - Bb - F7, soft low brass, vibes as the 33 wait and hope |
| 43.00 | 1290 | analogy: music-box theme A1 over the cup-on-bottle analogy |
| 46.75 | 1402 | trips to daylight: march returns, 6 whistlers, theme A1-A4 |
| 51.69 | 1551 | DEAD STOP on the jammed cable - held breath after midnight |
| 53.90 | 1617 | hauled by hand: warm pad returns, all thirty-three survived |
| 60.85 | 1826 | callback: Sailfish sails, relaxed swung version, vibes, walking pizzicato bass, brushes |
| 65.15 | 1955 | final Bb chord on hope answered, rings out to the end |

## SFX events
Level convention: every EVENT has a naive level (LU vs the voice stem, as the event's max momentary loudness); applied = naive - 6 dB (standard mix rule) + distance/intensity offsets. BEDS are integrated loudness, not reduced. 'mix LUFS' = the event's max momentary loudness in the final mix (voice stem = -13.3 LUFS integrated).

| # | time s | frame | cue | what | naive LU | applied LU | mix LUFS | pan |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 0.0 | amb_farm (bed, integrated) | sea air: breeze, gulls, water (hook-setting) | -29 | -29.0 | -42.3 | +0.00 |
| 2 | 1.090 | 32.7 | bell_knock | rescue bell knocks on the hull (hook) | -8 | -14.0 | -27.3 | +0.00 |
| 3 | 4.074 | 122.2 | family_murmur | harbour murmur + gulls off New Hampshire | -10 | -16.0 | -29.4 | +0.00 |
| 4 | 8.917 | 267.5 | warning_clank | routine dive: hatch clank + rigging rattle | -7 | -13.0 | -26.3 | +0.00 |
| 5 | 12.717 | 381.5 | doors_smash | sea rushes in: flood water through the valve (no voices) | -5 | -11.0 | -24.3 | +0.00 |
| 6 | 14.250 | 427.5 | amb_blast (bed, integrated) | underwater rumble bed (valve failure, gentle, respectful) | -18 | -18.0 | -31.3 | +0.00 |
| 7 | 18.480 | 554.4 | amb_farm2 (bed, integrated) | warm sea air returns (waiting-buoy-rescue-analogy-Sailfish) | -30 | -30.0 | -43.3 | +0.00 |
| 8 | 27.921 | 837.6 | cat_bell | marker buoy bell (gentle, far) | -16 | -22.0 | -35.3 | +0.20 |
| 9 | 30.265 | 908.0 | release_clank | rescue chamber lifted: chain tap + brass clink | -10 | -16.0 | -29.3 | +0.00 |
| 10 | 35.342 | 1060.3 | exploded_hit | Falcon lowers chamber: splash + cable clink | -6 | -12.0 | -25.3 | +0.00 |
| 11 | 39.553 | 1186.6 | fall_whistle | divers descend: underwater whoosh + splash | -6 | -12.0 | -25.3 | +0.00 |
| 12 | 42.915 | 1287.5 | squeeze_creak | cup seal creak over the bottle | -9 | -15.0 | -28.3 | +0.00 |
| 13 | 44.808 | 1344.2 | hands_strain | cup docks: soft whoosh + seal creak | -10 | -16.0 | -29.3 | +0.00 |
| 14 | 48.224 | 1446.7 | empty_swell | daylight swell as men surface in blankets | -10 | -16.0 | -29.3 | +0.00 |
| 15 | 51.685 | 1550.6 | house_wreck | cable jammed: strain whoosh + soft thud (gentle) | -5 | -11.0 | -24.3 | +0.00 |
| 16 | 51.685 | 1550.6 | impact_boom | jam moment: soft thud, then quiet | -12 | -18.0 | -31.3 | +0.00 |
| 17 | 56.603 | 1698.1 | empty_pop | bell hauled free: pop + relief | -5 | -11.0 | -24.3 | +0.00 |
| 18 | 58.339 | 1750.2 | chickens_gone | dockside quiet murmur, chamber honoured | -13 | -19.0 | -32.6 | +0.00 |
| 19 | 58.339 | 1750.2 | survived_clank | chamber honoured: quiet brass clanks | -11 | -17.0 | -30.3 | +0.00 |
| 20 | 60.823 | 1824.7 | crater_steps | deck steps as Sailfish sails | -16 | -22.0 | -35.3 | +0.00 |
| 21 | 61.623 | 1848.7 | theatre_step | quiet deck step 2/3 on Sailfish | -16 | -22.0 | -35.3 | +0.20 |
| 22 | 62.423 | 1872.7 | theatre_step | quiet deck step 3/3 on Sailfish | -16 | -22.0 | -35.3 | +0.00 |
| 23 | 64.835 | 1945.1 | final_chime | soft triangle chime on the final chord | -12 | -18.0 | -31.3 | +0.30 |
