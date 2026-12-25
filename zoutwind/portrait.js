/*
Zoutwind, personagemaker voor 2d20-rollenspel
Copyright (C) 2026 sleepruim
SPDX-License-Identifier: GPL-3.0-or-later

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/
"use strict";
let portraitNo = 0;
// Tekent een personage als SVG. Gebruikt alleen vaste waarden uit data.js, nooit vrije tekst.
function portrait(c) {
  const u = "p" + portraitNo++;
  const o = ORIGINS.find(x => x.id === c.origin);
  const L = c.look, pick = id => LOOKS.find(l => l.id === id).colors[L[id]];
  const skin = pick("skin"), hc = pick("hairc"), eye = pick("eye");
  const covered = L.head === 1 || L.head === 2;
  const dark = "#2b0f2c";
  const p = (d, f, x = "") => `<path d="${d}" fill="${f}" ${x}/>`;
  const line = (d, s, w, x = "") => p(d, "none", `stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}`);
  const face = "M138 196C138 138 164 116 200 116S262 138 262 196C262 246 238 296 200 298C162 296 138 246 138 196Z";

  let back = "", front = "";
  if (!covered) {
    if (L.hair === 1) back = p("M200 88C130 88 116 150 118 220C120 290 108 330 118 372H282C292 330 280 290 282 220C284 150 270 88 200 88Z", hc);
    if (L.hair === 2) back = [[128,170,34],[122,218,32],[134,262,26],[272,170,34],[278,218,32],[266,262,26],[150,126,36],[250,126,36],[200,106,40]].map(([x,y,r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${hc}"/>`).join("");
    if (L.hair === 3) back = p("M200 92C140 92 126 140 132 208H268C274 140 260 92 200 92Z", hc);
    if (L.hair === 0) front = p("M132 196C122 128 156 92 206 92C258 92 280 132 268 196C262 170 254 156 240 146C208 158 172 154 152 148C142 160 138 176 132 196Z", hc);
    if (L.hair === 1) front = p("M134 214C130 140 160 100 200 100C240 100 270 140 266 214C258 176 236 146 200 128C164 146 142 176 134 214Z", hc);
    if (L.hair === 2) front = [[158,136,20],[186,126,22],[216,126,22],[243,137,20]].map(([x,y,r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${hc}"/>`).join("");
    if (L.hair === 3) front = p("M134 200C130 130 164 98 204 98C246 98 270 134 266 200C256 164 236 142 176 136C152 150 142 172 134 200Z", hc)
      + [0,1,2,3,4,5].map(i => `<ellipse cx="${270 + (i % 2) * 5}" cy="${222 + i * 27}" rx="15" ry="18" fill="${hc}" stroke="${dark}" stroke-opacity=".35" stroke-width="3"/>`).join("") + `<rect x="260" y="368" width="26" height="9" rx="3" fill="${o.trim}"/>`;
  }
  const mark = [
    "",
    line("M232 164L222 238", "#fff", 4, 'opacity=".55"'),
    [0,1,2,3,4].map(i => `<circle cx="${176 + i * 12}" cy="${158 - (2 - Math.abs(2 - i)) * 4}" r="3.5" fill="${o.trim}"/>`).join(""),
    line("M200 272V297M190 274V292M210 274V292", o.trim, 4),
    p("M139 214C148 246 166 250 200 246C234 250 252 246 261 214C262 262 240 312 200 314C160 312 138 262 139 214ZM180 262Q200 272 220 262Q200 254 180 262Z", hc, 'fill-rule="evenodd"'),
    [[160,226],[170,233],[163,239],[177,224],[226,225],[234,233],[241,227],[230,240]].map(([x,y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="#5a2418" opacity=".6"/>`).join(""),
  ][L.mark];
  const head = [
    "",
    p("M124 206C112 120 152 82 202 82C254 82 288 122 276 206C268 170 246 150 200 150S132 170 124 206Z", o.cloth) + line("M128 168C160 128 230 118 274 160M136 132C176 104 232 104 262 128", o.trim, 5, 'opacity=".8"') + p("M264 180C296 210 300 270 288 340L262 330C274 280 270 230 258 200Z", o.cloth),
    p("M200 66C118 66 98 150 106 240C110 300 120 330 138 352C142 300 128 250 134 200C140 150 168 128 200 128S260 150 266 200C272 250 258 300 262 352C280 330 290 300 294 240C302 150 282 66 200 66Z", o.cloth) + line("M138 346C142 300 128 250 134 200C140 150 168 128 200 128S260 150 266 200C272 250 258 300 262 346", o.trim, 5),
    line("M134 160C170 140 230 140 266 160", "#3a2430", 13) + [172,228].map(x => `<circle cx="${x}" cy="148" r="24" fill="#3a2430"/><circle cx="${x}" cy="148" r="17" fill="#5cc4c0"/><path d="M${x-10} 150Q${x-8} 138 ${x+3} 137" stroke="#e8fffb" stroke-width="4" fill="none" stroke-linecap="round"/>`).join(""),
    line("M137 172Q200 134 263 172", o.trim, 7) + p("M200 128L212 148L200 170L188 148Z", "#e5718c", `stroke="${o.trim}" stroke-width="4"`),
  ][L.head];
  const eyes = [172, 228].map(x => p(`M${x-15} 200Q${x} 188 ${x+15} 200Q${x} 210 ${x-15} 200Z`, "#fff3ee") + `<circle cx="${x}" cy="199" r="6.8" fill="${eye}"/><circle cx="${x}" cy="199" r="3" fill="#160b12"/>` + line(`M${x-16} 200Q${x} 186 ${x+16} 200`, dark, 3.5)).join("")
    + line("M154 182Q170 172 188 180M212 180Q230 172 246 182", L.hair === 4 || covered ? dark : hc, 6);

  return `<svg viewBox="0 0 400 480" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Portret van het personage">
<defs><linearGradient id="${u}s" x2="0" y2="1"><stop stop-color="#5a2350"/><stop offset="1" stop-color="#ef9a9c"/></linearGradient><clipPath id="${u}f"><path d="${face}"/></clipPath><clipPath id="${u}b"><path d="M34 480C40 398 92 366 160 346H240C308 366 360 398 366 480Z"/></clipPath></defs>
<rect width="400" height="480" fill="url(#${u}s)"/>
<g fill="none" stroke="#ffd9d2" transform="rotate(-24 200 150)"><ellipse cx="200" cy="210" rx="330" ry="120" stroke-width="16" opacity=".32"/><ellipse cx="200" cy="210" rx="298" ry="100" stroke-width="5" opacity=".5"/></g>
<circle cx="72" cy="86" r="26" fill="#ffe9dc"/>
${p("M0 330L46 318L62 270L78 268L88 316L150 330L400 312V480H0Z", "#c9647f")}
${p("M0 372Q90 326 190 366T400 340V480H0Z", "#f0a9ab")}${p("M0 412Q120 372 230 410T400 392V480H0Z", "#fbd6d0")}
${back}
${p("M168 270H232V360Q200 392 168 360Z", skin)}${p("M168 290Q204 322 232 280V360Q218 376 200 376Q196 330 168 300Z", dark, 'opacity=".28"')}
${p("M34 480C40 398 92 366 160 346Q200 392 240 346C308 366 360 398 366 480Z", o.cloth)}
<g clip-path="url(#${u}b)">${p("M250 330C260 390 246 440 256 480H380V340Z", dark, 'opacity=".25"')}</g>
${line("M156 348Q200 398 244 348", o.trim, 11)}${line("M200 386L188 480", o.trim, 6)}<circle cx="198" cy="400" r="13" fill="${o.trim}"/><circle cx="198" cy="400" r="6" fill="${o.cloth}"/>
${covered ? "" : `<ellipse cx="136" cy="208" rx="11" ry="18" fill="${skin}"/><ellipse cx="264" cy="208" rx="11" ry="18" fill="${skin}"/>`}
${p(face, skin)}
<g clip-path="url(#${u}f)">${p("M214 100C240 160 226 220 236 250C230 280 214 290 200 300H280V100Z", dark, 'opacity=".17"')}</g>
${L.mark === 4 ? mark : ""}${eyes}
${line("M203 196C206 216 214 226 210 232Q202 238 193 233", dark, 3.5, 'opacity=".6"')}
${line("M181 262Q200 270 219 261", "#7c2a3c", 5)}
${L.mark === 4 ? "" : mark}${front}${head}</svg>`;
}
