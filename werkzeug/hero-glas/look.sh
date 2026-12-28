# look.sh <ausgabe> <eingabe-optionen...> -- <ausgabe-optionen...>
out=$1; shift; IN=(); while [ "$1" != -- ]; do IN+=("$1"); shift; done; shift
f=gbrpf32le
FC="[0:v]scale=1920:1080:flags=lanczos,format=gbrp[s0];[s0]split[s1][s2];
[1:v]format=gbrp[vx];[2:v]format=gbrp[vy];[3:v]format=gbrp[gx];[4:v]format=gbrp[gy];
[5:v]format=gbrp,format=$f[r];[6:v]format=gbrp,format=$f[dk];[7:v]format=gbrp,format=$f[ton];
[s1][vx][vy]displace=edge=mirror,format=$f[base];
[s2]format=gbrp16le,colorchannelmixer=.3:.59:.11:0:.3:.59:.11:0:.3:.59:.11,lutrgb=r='clip((val/maxval-0.72)/0.24,0,1)*maxval':g='clip((val/maxval-0.72)/0.24,0,1)*maxval':b='clip((val/maxval-0.72)/0.24,0,1)*maxval',format=$f[h0];[8:v]format=gbrp,format=$f[gw];[h0][gw]blend=all_mode=multiply,split[h1][h2];
[h1]scale=960:540:flags=area,format=$f,split=4[a][b][c][d];
[a]gblur=12:steps=4,exposure=2.4,colorchannelmixer=rr=1:gg=.93:bb=.8[a1];[b]gblur=42:steps=4,exposure=3,exposure=1.1,colorchannelmixer=rr=1:gg=.84:bb=.62[b1];[c]gblur=120:steps=4,exposure=3,exposure=2.5,colorchannelmixer=rr=1:gg=.76:bb=.5[c1];
[d]gblur=sigma=130:sigmaV=9:steps=4,exposure=2.3,colorchannelmixer=rr=1:gg=.85:bb=.7[d1];[a1][b1]blend=all_mode=addition[ab];[ab][c1]blend=all_mode=addition[abc];[abc][d1]blend=all_mode=addition,scale=1920:1080:flags=bicubic,format=$f[gl1];
[h2]format=gbrp,vflip[g0];[g0][gx][gy]displace=edge=blank,format=$f,gblur=2.5:steps=3,colorchannelmixer=rr=.52:gg=.44:bb=.32[ghost];
[base][dk]blend=all_mode=multiply[b2];[b2][ton]blend=all_mode=addition[b3];
[b3][gl1]blend=all_mode=addition[c0];[c0][ghost]blend=all_mode=addition:all_opacity=${SPIEGELUNG:-1}[c2];[c2][r]blend=all_mode=addition,format=gbrp,noise=alls=3:allf=t,format=yuv420p[v]"
I=(); for m in vx vy gx gy riss dunkel ton gewicht; do I+=(-i $m.png); done
ffmpeg -v error -y -filter_complex_threads 3 -threads 2 "${IN[@]}" "${I[@]}" -filter_complex "$FC" -map "[v]" "$@" "$out"
