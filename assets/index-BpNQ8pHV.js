(function(){const e=document.createElement("link").relList;if(e&&e.supports&&e.supports("modulepreload"))return;for(const i of document.querySelectorAll('link[rel="modulepreload"]'))n(i);new MutationObserver(i=>{for(const r of i)if(r.type==="childList")for(const a of r.addedNodes)a.tagName==="LINK"&&a.rel==="modulepreload"&&n(a)}).observe(document,{childList:!0,subtree:!0});function t(i){const r={};return i.integrity&&(r.integrity=i.integrity),i.referrerPolicy&&(r.referrerPolicy=i.referrerPolicy),i.crossOrigin==="use-credentials"?r.credentials="include":i.crossOrigin==="anonymous"?r.credentials="omit":r.credentials="same-origin",r}function n(i){if(i.ep)return;i.ep=!0;const r=t(i);fetch(i.href,r)}})();function Zt(s,e,t){return Number.isFinite(s)?Math.max(e,Math.min(t,s)):e}function qe(s){return Zt(s,0,1)}function Nn(s){if(s.length===0)return-1/0;let e=-1/0;for(let n=0;n<s.length;n++)s[n]>e&&(e=s[n]);if(!Number.isFinite(e))return e;let t=0;for(let n=0;n<s.length;n++)t+=Math.exp(s[n]-e);return e+Math.log(t)}function Wc(s){const e=Math.abs(s),t=1/(1+.5*e),n=t*Math.exp(-e*e-1.26551223+t*(1.00002368+t*(.37409196+t*(.09678418+t*(-.18628806+t*(.27886807+t*(-1.13520398+t*(1.48851587+t*(-.82215223+t*.17087277)))))))));return s>=0?n:2-n}function Xc(s){return .5*Wc(-s/Math.SQRT2)}const _o=7,vo=[.9999999999998099,676.5203681218851,-1259.1392167224028,771.3234287776531,-176.6150291621406,12.507343278686905,-.13857109526572012,9984369578019572e-21,15056327351493116e-23];function Xn(s){if(s<.5)return Math.log(Math.PI/Math.sin(Math.PI*s))-Xn(1-s);const e=s-1;let t=vo[0];for(let i=1;i<_o+2;i++)t+=vo[i]/(e+i);const n=e+_o+.5;return .5*Math.log(2*Math.PI)+(e+.5)*Math.log(n)-n+Math.log(t)}function yo(s,e){let t=0;for(let r=0;r<s.length;r++)t+=s[r];if(t<=0)return 0;let n=0;for(let r=0;r<e.length;r++)n+=e[r];let i=Xn(n)+Xn(t+1)-Xn(n+t);for(let r=0;r<s.length;r++)i+=Xn(e[r]+s[r])-Xn(e[r])-Xn(s[r]+1);return i}function ql(s){let e=s>>>0;return()=>{e|=0,e=e+1831565813|0;let t=Math.imul(e^e>>>15,1|e);return t=t+Math.imul(t^t>>>7,61|t)^t,((t^t>>>14)>>>0)/4294967296}}function Ba(s,e=.25){const t=qe(s.damage_received/Math.max(s.player_max_health,1)),n=s.resources_available<=1e-6?.5:qe(s.resources_consumed/s.resources_available),i=qe(s.combat_duration_sec/65),a=s.completed&&s.player_survived&&!s.abandoned?0:e;return qe(.42*t+.28*n+.25*i+a)}function qc(s,e=.8){const t=Math.max(s.combat_duration_sec,1),n=Math.max(e,.1),i=s.offensive_actions+s.defensive_actions+s.evasive_actions;let r=1/3,a=1/3,o=1/3,l=!1;i>0&&(r=s.offensive_actions/i,a=s.defensive_actions/i,o=s.evasive_actions/i,l=!0);const c=qe(s.offensive_actions/t/n),h=qe(s.evasive_actions/t/(.6*n)),d=s.damage_mitigated+s.damage_received,u=d>1e-6?s.damage_mitigated/d:a,m=l?qe(.65*r+.35*c):0,_=l?qe(.7*a+.3*u):0,v=l?qe(.75*o+.25*h):0;let p=.5;if(l){const g=.3333333333333333,y=((r-g)**2+(a-g)**2+(o-g)**2)/3,x=Math.SQRT2/3;p=qe(1-Math.sqrt(y)/x)}const f=s.resources_available<=1e-6?.5:qe(1-s.resources_consumed/s.resources_available);return{aggressive:m,defensive:_,balanced:p,evasive:v,resource_conscious:f}}const $c={gridSize:31,gridMin:.05,gridMax:.95,studentTDf:4,maxHypotheses:4,skillHazard:.025,skillLocalDrift:.032,styleHazard:.04,styleWithinDiscount:.92,stylePriorAlpha:[1.5,1.5,1.5],resourcePrior:[2,2],styleUncertaintyTau:35,expectedActionRateHz:.8,preserveAnchor:!0,anchorMinLogWeight:-7.5,streakHazardTemper:1};function or(s,e){const t=s.length;if(e<=0||t<2)return s;const n=.5*e,i=new Float64Array(t);let r=0;for(let a=0;a<t;a++){let o=(1-e)*s[a];a>0&&(o+=n*s[a-1]),a<t-1&&(o+=n*s[a+1]),i[a]=o}i[0]+=n*s[0],i[t-1]+=n*s[t-1];for(let a=0;a<t;a++)r+=i[a];if(r>0)for(let a=0;a<t;a++)i[a]/=r;return i}class xo{config;gridC;priorP0;skillHyps;styleHyps;offTempoEma=.5;evaTempoEma=.5;mitRatioEma=.5;observationCount=0;lastSkillShiftProb=0;lastStyleShiftProb=0;lastObservedDifficulty=.5;constructor(e={}){this.config={...$c,...e};const t=this.config;this.gridC=new Float64Array(t.gridSize);const n=(t.gridMax-t.gridMin)/(t.gridSize-1);for(let i=0;i<t.gridSize;i++)this.gridC[i]=t.gridMin+i*n;this.priorP0=new Float64Array(t.gridSize).fill(1/t.gridSize),this.skillHyps=[{runLength:0,logWeight:0,pGrid:Float64Array.from(this.priorP0)}],this.styleHyps=[{runLength:0,logWeight:0,alphaB:[...t.stylePriorAlpha],alphaRes:t.resourcePrior[0],betaRes:t.resourcePrior[1]}]}get pSkill(){const e=new Float64Array(this.config.gridSize);for(const n of this.skillHyps){const i=Math.exp(n.logWeight);for(let r=0;r<e.length;r++)e[r]+=i*n.pGrid[r]}let t=0;for(let n=0;n<e.length;n++)t+=e[n];if(t>0){for(let n=0;n<e.length;n++)e[n]/=t;return e}return Float64Array.from(this.priorP0)}get skillMean(){const e=this.pSkill;let t=0;for(let n=0;n<e.length;n++)t+=e[n]*this.gridC[n];return t}get skillStd(){const e=this.pSkill,t=this.skillMean;let n=0;for(let i=0;i<e.length;i++){const r=this.gridC[i]-t;n+=e[i]*r*r}return Math.sqrt(Math.max(0,n))}get skillConfidence(){const e=(this.config.gridMax-this.config.gridMin)/Math.sqrt(12);return qe(1-this.skillStd/Math.max(e,1e-6))}get posteriorEntropyNormalized(){const e=this.pSkill;let t=0;for(let i=0;i<e.length;i++){const r=Math.max(e[i],1e-12);t-=r*Math.log(r)}const n=Math.log(Math.max(e.length,2));return qe(t/n)}credibleInterval(e=.05){const t=this.pSkill;let n=0,i=t.length-1,r=t.length-1,a=!1,o=!1;for(let c=0;c<t.length;c++)n+=t[c],!a&&n>=e/2&&(i=c,a=!0),!o&&n>=1-e/2&&(r=c,o=!0);i=Math.max(0,Math.min(t.length-1,i)),r=Math.max(i,Math.min(t.length-1,r));const l=t.length>1?.5*(this.gridC[1]-this.gridC[0]):.015;return[qe(this.gridC[i]-l),qe(this.gridC[r]+l)]}get marginalAlphaB(){const e=[0,0,0];for(const t of this.styleHyps){const n=Math.exp(t.logWeight);e[0]+=n*t.alphaB[0],e[1]+=n*t.alphaB[1],e[2]+=n*t.alphaB[2]}return e}get behaviourUncertainty(){const e=this.config.stylePriorAlpha[0]+this.config.stylePriorAlpha[1]+this.config.stylePriorAlpha[2],t=this.marginalAlphaB;return 1/(1+Math.max(0,t[0]+t[1]+t[2]-e)/Math.max(this.config.styleUncertaintyTau,1e-6))}get behaviourVector(){const e=this.marginalAlphaB,t=Math.max(e[0]+e[1]+e[2],1e-9),n=e[0]/t,i=e[1]/t,r=e[2]/t,a=qe(.65*n+.35*this.offTempoEma),o=qe(.7*i+.3*this.mitRatioEma),l=qe(.75*r+.25*this.evaTempoEma),c=1/3,h=((n-c)**2+(i-c)**2+(r-c)**2)/3,d=Math.SQRT2/3,u=qe(1-Math.sqrt(h)/d);let m=0,_=0;for(const p of this.styleHyps){const f=Math.exp(p.logWeight);m+=f*p.alphaRes,_+=f*p.betaRes}const v=qe(m/Math.max(m+_,1e-9));return{aggressive:a,defensive:o,balanced:u,evasive:l,resource_conscious:v}}computeSkillLogLikelihood(e,t,n){const i=t.length,r=this.config.studentTDf,a=new Float64Array(i);for(let o=0;o<i;o++){const l=Math.max(n[o],.001),c=e-t[o];a[o]=-.5*(r+1)*Math.log1p(c*c/(r*l*l))-Math.log(l)}return a}stepSkillCandidates(e){const t=this.config,n=t.skillHazard,i=Math.log(Math.max(n,1e-12)),r=Math.log(Math.max(1-n,1e-12)),a=t.streakHazardTemper,o=this.priorP0.length,l=[],c=new Array(o);for(let y=0;y<o;y++)c[y]=Math.log(Math.max(this.priorP0[y],1e-15))+e[y];const h=Nn(c),d=new Float64Array(o);let u=0;for(let y=0;y<o;y++)d[y]=Math.exp(c[y]-h),u+=d[y];for(let y=0;y<o;y++)d[y]/=u;l.push({runLength:0,logWeight:i+a*h,pGrid:d});for(const y of this.skillHyps){const x=or(y.pGrid,t.skillLocalDrift),T=new Array(o);for(let E=0;E<o;E++)T[E]=Math.log(Math.max(x[E],1e-15))+e[E];const w=Nn(T),A=new Float64Array(o);let C=0;for(let E=0;E<o;E++)A[E]=Math.exp(T[E]-w),C+=A[E];for(let E=0;E<o;E++)A[E]/=C;l.push({runLength:y.runLength+1,logWeight:y.logWeight+r+a*w,pGrid:A})}let m=l[0];for(const y of l)y.runLength>m.runLength&&(m=y);const _=[...l].sort((y,x)=>x.logWeight-y.logWeight);let v;const p=_.slice(0,t.maxHypotheses);t.preserveAnchor&&!p.includes(m)?v=[..._.slice(0,Math.max(1,t.maxHypotheses-1)),m]:v=p;const f=v.map(y=>y.logWeight);let g=Nn(f);for(let y=0;y<f.length;y++)f[y]-=g;if(t.preserveAnchor){let y=0;for(let x=1;x<v.length;x++)v[x].runLength>v[y].runLength&&(y=x);if(f[y]<t.anchorMinLogWeight){f[y]=t.anchorMinLogWeight,g=Nn(f);for(let x=0;x<f.length;x++)f[x]-=g}}return{kept:v,lws:f}}simulateHypotheticalSkillPosterior(e,t,n,i=!0){const r=this.computeSkillLogLikelihood(e,t,n),a=this.priorP0.length;if(!i||this.observationCount===0){const d=or(this.pSkill,this.observationCount>0?this.config.skillLocalDrift:0),u=new Array(a);for(let p=0;p<a;p++)u[p]=Math.log(Math.max(d[p],1e-15))+r[p];const m=Nn(u),_=new Float64Array(a);let v=0;for(let p=0;p<a;p++)_[p]=Math.exp(u[p]-m),v+=_[p];for(let p=0;p<a;p++)_[p]/=v;return _}const{kept:o,lws:l}=this.stepSkillCandidates(r),c=new Float64Array(a);for(let d=0;d<o.length;d++){const u=Math.exp(l[d]);for(let m=0;m<a;m++)c[m]+=u*o[d].pGrid[m]}let h=0;for(let d=0;d<a;d++)h+=c[d];for(let d=0;d<a;d++)c[d]/=h;return c}updateSkill(e,t,n,i=!0){const r=Ba(e);this.lastObservedDifficulty=r;const a=this.computeSkillLogLikelihood(r,t,n),o=this.priorP0.length;if(!i||this.observationCount===0){const d=this.skillHyps[0],u=or(d.pGrid,this.observationCount>0?this.config.skillLocalDrift:0),m=new Array(o);for(let f=0;f<o;f++)m[f]=Math.log(Math.max(u[f],1e-15))+a[f];const _=Nn(m),v=new Float64Array(o);let p=0;for(let f=0;f<o;f++)v[f]=Math.exp(m[f]-_),p+=v[f];for(let f=0;f<o;f++)v[f]/=p;return this.skillHyps=[{runLength:d.runLength+1,logWeight:0,pGrid:v}],this.lastSkillShiftProb=0,this.observationCount+=1,0}const{kept:l,lws:c}=this.stepSkillCandidates(a);for(let d=0;d<l.length;d++)l[d].logWeight=c[d];this.skillHyps=l;let h=0;for(const d of l)d.runLength<=1&&(h+=Math.exp(d.logWeight));return this.lastSkillShiftProb=qe(h),this.observationCount+=1,this.lastSkillShiftProb}updatePlaystyle(e,t=!0){const n=this.config,i=[e.offensive_actions,e.defensive_actions,e.evasive_actions],r=i[0]+i[1]+i[2],a=n.stylePriorAlpha,o=e.resources_available<=1e-6?.5:qe(1-e.resources_consumed/e.resources_available);let l=0;if(!t||this.observationCount===0||r===0){const f=this.styleHyps[0],g=n.styleWithinDiscount;this.styleHyps=[{runLength:f.runLength+1,logWeight:0,alphaB:[g*f.alphaB[0]+i[0],g*f.alphaB[1]+i[1],g*f.alphaB[2]+i[2]],alphaRes:g*f.alphaRes+o,betaRes:g*f.betaRes+(1-o)}]}else{const f=n.styleHazard,g=Math.log(Math.max(f,1e-12)),y=Math.log(Math.max(1-f,1e-12)),x=n.styleWithinDiscount,T=[],w=yo(i,a);T.push({runLength:0,logWeight:g+w,alphaB:[a[0]+i[0],a[1]+i[1],a[2]+i[2]],alphaRes:n.resourcePrior[0]+o,betaRes:n.resourcePrior[1]+(1-o)});for(const M of this.styleHyps){const P=[Math.max(.5,x*M.alphaB[0]),Math.max(.5,x*M.alphaB[1]),Math.max(.5,x*M.alphaB[2])],B=yo(i,P);T.push({runLength:M.runLength+1,logWeight:M.logWeight+y+B,alphaB:[P[0]+i[0],P[1]+i[1],P[2]+i[2]],alphaRes:Math.max(.5,x*M.alphaRes)+o,betaRes:Math.max(.5,x*M.betaRes)+(1-o)})}T.sort((M,P)=>P.logWeight-M.logWeight);const A=T.slice(0,n.maxHypotheses),C=A.map(M=>M.logWeight),E=Nn(C);for(let M=0;M<A.length;M++)A[M].logWeight=C[M]-E;this.styleHyps=A;for(const M of A)M.runLength<=1&&(l+=Math.exp(M.logWeight))}this.lastStyleShiftProb=qe(l);const c=Math.max(e.combat_duration_sec,1),h=Math.max(n.expectedActionRateHz,.1),d=qe(e.offensive_actions/c/h),u=qe(e.evasive_actions/c/(.6*h)),m=e.damage_mitigated+e.damage_received,_=r>0?e.defensive_actions/r:1/3,v=m>1e-6?e.damage_mitigated/m:_,p=Math.min(.85,.3+.45*this.lastStyleShiftProb);return this.offTempoEma=p*d+(1-p)*this.offTempoEma,this.evaTempoEma=p*u+(1-p)*this.evaTempoEma,this.mitRatioEma=p*v+(1-p)*this.mitRatioEma,this.lastStyleShiftProb}snapshot(){const[e,t]=this.credibleInterval(.05);return{skillMean:this.skillMean,skillStd:this.skillStd,ciLow:e,ciHigh:t,entropy:this.posteriorEntropyNormalized,skillShiftProb:this.lastSkillShiftProb,styleShiftProb:this.lastStyleShiftProb,behaviour:this.behaviourVector,behaviourUncertainty:this.behaviourUncertainty}}}class $l{counts;factionAssignment;constructor(e,t={}){const n={};for(const r of Object.keys(e).sort()){const a=Math.trunc(e[r]);a>0&&(n[r]=a)}this.counts=n;const i={};for(const r of Object.keys(t).sort())r in n&&(i[r]=String(t[r]));this.factionAssignment=i}get totalEnemies(){let e=0;for(const t of Object.values(this.counts))e+=t;return e}get uniqueArchetypes(){return Object.keys(this.counts).length}get signature(){const e=Object.keys(this.counts).sort();return e.length===0?"empty":e.map(t=>`${t}:${this.counts[t]}`).join("|")}toCountVector(e){return e.map(t=>Number(this.counts[t]??0))}baseDifficultySum(e){let t=0;for(const[n,i]of Object.entries(this.counts))t+=e.get(n).difficulty_weight*i;return t}}const Yc={northern_forest:{region_id:"northern_forest",display_name:"Northern Forest",environment_type:"temperate_forest",terrain:{foliage_density:.85,elevation_variance:.35,chokepoint_factor:.45,visibility:.45,cover_density:.8},available_factions:["forest_raiders","wild_stalkers"],allowed_archetypes:["scout","guard","elite"],min_enemies:2,max_enemies:4,min_difficulty:.15,max_difficulty:.75,spawn_zones:[{zone_id:"nf_trail_north",label:"North Trail Clearing",center:[20,0,20],radius:14,max_spawn_points:5},{zone_id:"nf_grove_east",label:"Mossy Grove",center:[46,0,12],radius:12,max_spawn_points:4}],archetype_caps:{scout:3,guard:2,elite:1},preferred_archetypes:["scout","guard"],allow_mixed_factions:!1,compatible_faction_pairs:[],default_prior_difficulty:.35},rocky_mountains:{region_id:"rocky_mountains",display_name:"Rocky Mountains",environment_type:"alpine_highland",terrain:{foliage_density:.2,elevation_variance:.9,chokepoint_factor:.75,visibility:.7,cover_density:.55},available_factions:["iron_clans","mountain_watch"],allowed_archetypes:["scout","guard","elite","commander"],min_enemies:2,max_enemies:5,min_difficulty:.3,max_difficulty:.95,spawn_zones:[{zone_id:"rm_ridge_pass",label:"Highland Ridge Pass",center:[60,0,40],radius:15,max_spawn_points:6},{zone_id:"rm_crag_ledge",label:"Crag Outpost",center:[76,0,52],radius:13,max_spawn_points:5}],archetype_caps:{scout:3,guard:3,elite:2,commander:1},preferred_archetypes:["guard","elite"],allow_mixed_factions:!1,compatible_faction_pairs:[],default_prior_difficulty:.55},ancient_ruins:{region_id:"ancient_ruins",display_name:"Ancient Ruins",environment_type:"monolithic_ruins",terrain:{foliage_density:.3,elevation_variance:.5,chokepoint_factor:.65,visibility:.6,cover_density:.75},available_factions:["ruin_sentinels","oathbound_order"],allowed_archetypes:["guard","elite","commander"],min_enemies:2,max_enemies:4,min_difficulty:.4,max_difficulty:1,spawn_zones:[{zone_id:"ar_courtyard",label:"Sunken Courtyard",center:[-40,0,45],radius:16,max_spawn_points:5},{zone_id:"ar_colonnade",label:"Broken Colonnade",center:[-56,0,62],radius:12,max_spawn_points:4}],archetype_caps:{guard:3,elite:2,commander:1},preferred_archetypes:["elite","commander"],allow_mixed_factions:!0,compatible_faction_pairs:[["ruin_sentinels","oathbound_order"]],default_prior_difficulty:.65},village_outskirts:{region_id:"village_outskirts",display_name:"Village Outskirts",environment_type:"rural_settlement_border",terrain:{foliage_density:.4,elevation_variance:.15,chokepoint_factor:.3,visibility:.85,cover_density:.4},available_factions:["forest_raiders","militia_deserters"],allowed_archetypes:["scout","guard"],min_enemies:1,max_enemies:4,min_difficulty:.1,max_difficulty:.55,spawn_zones:[{zone_id:"vo_south_road",label:"South Road Crossing",center:[5,0,-35],radius:14,max_spawn_points:4},{zone_id:"vo_mill_field",label:"Old Mill Perimeter",center:[-22,0,-32],radius:14,max_spawn_points:4}],archetype_caps:{scout:3,guard:2},preferred_archetypes:["scout","guard"],allow_mixed_factions:!1,compatible_faction_pairs:[],default_prior_difficulty:.3}};function qr(s,e,t){return e===t||s.allow_mixed_factions?!0:s.compatible_faction_pairs.some(([n,i])=>n===e&&i===t||n===t&&i===e)}class jc{map=new Map;constructor(e=Yc){for(const[t,n]of Object.entries(e))this.map.set(t,n)}get(e){const t=this.map.get(e);if(!t)throw new Error(`Unknown region_id: ${e}`);return t}listIds(){return Array.from(this.map.keys())}all(){return Array.from(this.map.values())}}function Mo(s,e=[],t=null){return{region:s,history:[...e],spawnZoneId:t,activeFactions:[...s.available_factions]}}class za{constructor(e){this.library=e}requireSubordinateForCommander=!0;maxUniqueArchetypes=4;validate(e,t){const n=t.region,i=[],r=[];let a=0;for(const[d,u]of Object.entries(e.counts))u<0&&i.push(`negative_count:${d}`),u>0&&(r.push([d,u]),a+=u);if(a<n.min_enemies&&i.push(`below_min_enemies:${a}<${n.min_enemies}`),a>n.max_enemies&&i.push(`above_max_enemies:${a}>${n.max_enemies}`),r.length===0)return i.push("empty_composition"),{isValid:!1,softAffinity:0,violations:i};let o=0;const l=new Set,c=Object.keys(e.factionAssignment).length>0;for(const[d,u]of r){if(!this.library.has(d)){i.push(`unknown_archetype:${d}`);continue}const m=this.library.get(d);n.allowed_archetypes.includes(d)||i.push(`region_disallows_archetype:${d}`),m.allowed_regions.length>0&&!m.allowed_regions.includes(n.region_id)&&i.push(`archetype_disallows_region:${d}@${n.region_id}`);const _=n.archetype_caps[d];_!==void 0&&u>_&&i.push(`archetype_cap_exceeded:${d}:${u}>${_}`);const v=m.factions.filter(p=>t.activeFactions.includes(p));if(v.length===0)i.push(`no_valid_faction_in_region:${d}`);else if(c&&d in e.factionAssignment){const p=e.factionAssignment[d];v.includes(p)?l.add(p):i.push(`invalid_chosen_faction:${d}:${p}`)}else l.add(v[0]);o+=m.difficulty_weight*u}const h=Math.min(1,o/Math.max(n.max_enemies*.4,1));if(h<n.min_difficulty-1e-9&&i.push(`below_min_difficulty:${h.toFixed(3)}<${n.min_difficulty.toFixed(3)}`),h>n.max_difficulty+1e-9&&i.push(`above_max_difficulty:${h.toFixed(3)}>${n.max_difficulty.toFixed(3)}`),c){const d=Array.from(l).sort();for(let u=0;u<d.length;u++)for(let m=u+1;m<d.length;m++)qr(n,d[u],d[m])||i.push(`incompatible_factions:${d[u]}+${d[m]}`)}else this.existsCompatibleFactionAssignment(r,t)||i.push("no_compatible_faction_assignment");return this.requireSubordinateForCommander&&(e.counts.commander??0)>0&&e.totalEnemies<=(e.counts.commander??0)&&i.push("commander_without_subordinates"),e.uniqueArchetypes>this.maxUniqueArchetypes&&i.push(`too_many_unique_archetypes:${e.uniqueArchetypes}>${this.maxUniqueArchetypes}`),i.length>0?{isValid:!1,softAffinity:0,violations:Array.from(new Set(i))}:{isValid:!0,softAffinity:this.computeSoftAffinity(r,t),violations:[]}}existsCompatibleFactionAssignment(e,t){const n=[];for(const[a]of e){if(!this.library.has(a))return!1;const o=this.library.get(a).factions.filter(l=>t.activeFactions.includes(l));if(o.length===0)return!1;n.push(o)}if(n[0].filter(a=>n.every(o=>o.includes(a))).length>0)return!0;const r=(a,o)=>{if(a===n.length)return!0;for(const l of n[a])if(o.every(c=>qr(t.region,l,c))){if(o.push(l),r(a+1,o))return!0;o.pop()}return!1};return r(0,[])}computeSoftAffinity(e,t){const n=t.region,i=n.terrain;let r=0,a=0,o=0,l=0;for(const[d,u]of e){r+=u,n.preferred_archetypes.includes(d)&&(a+=u);const m=this.library.get(d),_=m.combat_role.toLowerCase();let v=.65;_.includes("flanker")||_.includes("scout")||_.includes("skirmish")?v=.55*i.foliage_density+.45*i.cover_density:_.includes("tank")||_.includes("frontline")||_.includes("guard")?v=.55*i.chokepoint_factor+.45*(1-.5*i.foliage_density):(_.includes("leader")||_.includes("commander"))&&(v=.5*i.visibility+.5*i.elevation_variance),m.preferred_terrain!=="any"&&m.preferred_terrain===n.environment_type&&(v=Math.min(1,v+.2)),o+=v*u,l+=u}const c=a/Math.max(r,1),h=o/Math.max(l,1);return qe(.45*c+.55*h)}}class Yl{constructor(e,t){this.library=e,this.constraintEngine=t??new za(e)}constraintEngine;generate(e,t=null){const n=e.region,i=n.allowed_archetypes.filter(c=>this.library.has(c)).sort(),r=[],a=(c,h,d)=>{if(c===i.length){let v=0;for(const p of Object.values(h))v+=p;v>=n.min_enemies&&v<=n.max_enemies&&r.push({...h});return}const u=i[c],m=n.archetype_caps[u]??n.max_enemies,_=Math.min(d,m);for(let v=0;v<=_;v++)v>0?h[u]=v:delete h[u],a(c+1,h,d-v);delete h[u]};a(0,{},n.max_enemies);const o=[],l=[];for(const c of r){const h=this.assignCompatibleFactions(c,e),d=new $l(c,h),u=this.constraintEngine.validate(d,e);u.isValid?o.push(d):l.push({composition:d,reasons:u.violations})}if(t!==null&&o.length>1){const c=ql(t);for(let h=o.length-1;h>0;h--){const d=Math.floor(c()*(h+1));[o[h],o[d]]=[o[d],o[h]]}}return{valid:o,rejected:l}}assignCompatibleFactions(e,t){const n=Object.keys(e).filter(l=>e[l]>0&&this.library.has(l)).sort();if(n.length===0)return{};const i={};for(const l of n){const c=this.library.get(l).factions.filter(h=>t.activeFactions.includes(h));if(c.length===0)return{};i[l]=c}const r=i[n[0]].filter(l=>n.every(c=>i[c].includes(l))).sort();if(r.length>0){const l={};for(const c of n)l[c]=r[0];return l}const a={},o=l=>{if(l===n.length)return!0;const c=n[l];for(const h of i[c])if(Object.values(a).every(u=>qr(t.region,h,u))){if(a[c]=h,o(l+1))return!0;delete a[c]}return!1};return o(0)?a:{}}}function jl(s,e){let t=0;const n=s.f,i=s.t,r=s.l,a=s.r,o=s.v;for(;n[t]>=0;)t=e[n[t]]<=i[t]?r[t]:a[t];return o[t]}function Ha(s,e,t,n,i,r,a,o){const l=s.toCountVector(o),c=s.baseDifficultySum(e),h=qe(c/Math.max(a.region.max_enemies*.4,1));let d=0,u=0;for(const[_,v]of Object.entries(s.counts)){const p=e.get(_);d+=p.max_health*v,u+=p.attack_damage*v}const m=a.region.terrain;return[...l,s.totalEnemies,s.uniqueArchetypes,h,d/1e3,u/150,t,n,i,r,m.foliage_density,m.elevation_variance,m.chokepoint_factor,m.visibility,m.cover_density]}class Zc{archetypeOrder;skillColIdx;calibration;ood;trees;nTrees;constructor(e){this.archetypeOrder=[...e.archetype_order],this.skillColIdx=e.skill_col_idx,this.calibration={...e.calibration},this.ood={...e.ood,ctx_mean:[...e.ood.ctx_mean],ctx_std:[...e.ood.ctx_std]},this.trees=e.trees,this.nTrees=e.trees.length}get nEstimators(){return this.nTrees}rawPredictOne(e){const t=Float32Array.from(e);return this.rawPredictF32(t)}rawPredictF32(e){let t=0,n=0;for(let a=0;a<this.nTrees;a++){const o=jl(this.trees[a],e);t+=o,n+=o*o}const i=t/this.nTrees,r=Math.max(0,n/this.nTrees-i*i);return{mu:qe(i),rfStd:Math.max(.015,Math.sqrt(r))}}predictOneCalibrated(e){const{mu:t,rfStd:n}=this.rawPredictOne(e),i=this.calibration.rf_scale*n,r=this.calibration.obs_noise_sigma;return{mu:t,rfStd:i,totStd:Math.sqrt(i*i+r*r)}}precomputeRegionTable(e,t,n,i,r,a,o){const l=e.length,c=o.length,h=new Array(l),d=new Array(l),u=new Array(l),m=this.calibration.obs_noise_sigma**2,_=this.calibration.rf_scale;for(let v=0;v<l;v++){const p=Ha(e[v],n,.5,i,r,a,t,this.archetypeOrder),f=Float32Array.from(p),g=new Float64Array(c),y=new Float64Array(c),x=new Float64Array(c);for(let T=0;T<c;T++){f[this.skillColIdx]=Math.fround(o[T]);const{mu:w,rfStd:A}=this.rawPredictF32(f),C=_*A;g[T]=w,y[T]=C,x[T]=Math.sqrt(C*C+m)}h[v]=g,d[v]=y,u[v]=x}return{predMat:h,rfStdMat:d,totStdMat:u}}}class Kc{archetypeOrder;residualStd;trees;nTrees;constructor(e){this.archetypeOrder=[...e.archetype_order],this.residualStd=e.residual_std,this.trees=e.trees,this.nTrees=e.trees.length}get nEstimators(){return this.nTrees}predictOne(e){const t=Float32Array.from(e);let n=0,i=0;for(let o=0;o<this.nTrees;o++){const l=jl(this.trees[o],t);n+=l,i+=l*l}const r=n/this.nTrees,a=Math.max(0,i/this.nTrees-r*r);return{mu:qe(r),std:Math.max(this.residualStd*.5,Math.sqrt(a))}}}function Ki(s,e,t){const n=s.baseDifficultySum(e),i=Math.max(t.region.max_enemies*.4,1);return qe(n/i)}function Zl(s,e,t){const n=Math.max(s.totalEnemies,1);let i=0,r=0,a=0,o=0;for(const[x,T]of Object.entries(s.counts)){const w=e.get(x).combat_role.toLowerCase(),A=T/n;w.includes("scout")||w.includes("flanker")||w.includes("skirmish")?i+=A:w.includes("guard")||w.includes("frontline")?r+=A:w.includes("tank")||w.includes("heavy")||w.includes("elite")?a+=A:(w.includes("commander")||w.includes("leader"))&&(o+=A)}let l=0;for(const x of[i,r,a,o])x>0&&l++;const c=Math.min(1,l/2.5),h=.5*Math.min(1,r+.7*i)+.5*(1-Math.max(0,a-.6)),d=.55*Math.min(1,r+.8*a)+.45*(1-Math.abs(i-.25)),u=c,m=.6*Math.min(1,i+.6*r)+.4*(1-.6*a),v=.6*qe(1-Math.max(0,n-2)*.2)+.4*(1-.5*a),p=[t.aggressive,t.defensive,t.balanced,t.evasive,t.resource_conscious],f=p.reduce((x,T)=>x+T,0);if(f<=1e-6)return qe(.5*c+.5);const g=[h,d,u,m,v];let y=0;for(let x=0;x<5;x++)y+=p[x]*g[x];return y/=f,qe(.8*y+.2*c)}const Va={horizonMode:"cold_or_shift_gated",stdThreshold:.11,entropyThreshold:.72,epistemicSpreadThreshold:.055,shiftProbThreshold:.2,coldStepsLimit:4,wD:.5,wB:.18,wN:.18,wC:.14,suitabilitySigma:.18,deltaOverload:.25,alphaOverload:.2,lookaheadGamma:1.4,lookaheadTopM:8,historyDecay:.65,historyWindow:8,tieEpsilon:1e-6},Jc={...Va,horizonMode:"always_h1"},Qc=[-Math.sqrt(3),0,Math.sqrt(3)],eh=[1/6,2/3,1/6];class $s{constructor(e,t,n={},i={},r="caper-bhbrs-v0.4.0"){this.library=e,this.oodWrapper=t,this.selectorConfig={...Va,...n},this.beliefConfig=i,this.algorithmVersion=r,this.constraintEngine=new za(e),this.candidateGenerator=new Yl(e,this.constraintEngine),this.archOrder=e.listIds()}constraintEngine;candidateGenerator;archOrder;selectorConfig;beliefConfig;algorithmVersion;beliefs=new Map;tableCache=new Map;getOrCreateBelief(e){let t=this.beliefs.get(e);return t||(t=new xo(this.beliefConfig),this.beliefs.set(e,t)),t}resetPlayer(e){this.beliefs.set(e,new xo(this.beliefConfig))}coverageCounts(e){const t=new Float64Array(this.archOrder.length),n=e.slice(-this.selectorConfig.historyWindow),i=n.length;for(let r=0;r<i;r++){const a=this.selectorConfig.historyDecay**(i-1-r),o=n[r];for(let l=0;l<this.archOrder.length;l++)t[l]+=a*Number(o.composition[this.archOrder[l]]??0)}return t}static concaveDiversity(e,t){let n=0,i=0,r=0;for(let a=0;a<e.length;a++){const o=e[a];n+=o,o>0&&(i+=Math.sqrt(t[a]+o)-Math.sqrt(t[a]),r+=Math.sqrt(o))}return n<=0?0:Zt(i/Math.max(r,1e-6),0,1)}getRegionTables(e,t,n){const i=t.behaviourVector,r=Math.round(i.aggressive*20)/20,a=Math.round(i.defensive*20)/20,o=Math.round(i.resource_conscious*20)/20,l=Math.round(n.region.terrain.foliage_density*1e3)/1e3,c=Math.round(n.region.terrain.chokepoint_factor*1e3)/1e3,h=`${n.region.region_id}|${e.map(m=>m.signature).join(",")}|${r}|${a}|${o}|${l}|${c}`,d=this.tableCache.get(h);if(d)return d;const u=this.oodWrapper.predictRegionTables(e,n,r,a,o,t.gridC);return this.tableCache.size<512&&this.tableCache.set(h,u),u}vectorizedQdAndOverload(e,t,n,i,r){const a=this.selectorConfig,o=e.length,l=i.length,c=a.suitabilitySigma*a.suitabilitySigma,h=new Float64Array(o),d=new Float64Array(o);for(let u=0;u<o;u++){const m=e[u],_=t[u],v=n[u];let p=0,f=0;for(let g=0;g<l;g++){const y=m[g]-i[g];p+=Math.exp(-(y*y)/(2*(c+_[g]*_[g])))*r[g];const x=(i[g]+a.deltaOverload-m[g])/Math.max(v[g],1e-4);f+=(1-Xc(x))*r[g]}h[u]=p,d[u]=f}return{qdVec:h,overVec:d}}shouldActivateH2(e,t,n){const i=this.selectorConfig;if(n.length<=1||i.horizonMode==="always_h1")return!1;if(i.horizonMode==="always_h2")return!0;if(i.horizonMode==="std_gated")return e.skillStd>=i.stdThreshold;if(i.horizonMode==="entropy_gated")return e.posteriorEntropyNormalized>=i.entropyThreshold;if(i.horizonMode==="info_gated"){let r=0;for(const a of n)r=Math.max(r,Math.sqrt(Math.max(0,t[a])));return r>=i.epistemicSpreadThreshold||e.lastSkillShiftProb>=i.shiftProbThreshold}if(i.horizonMode==="cold_or_shift_gated")return e.observationCount<i.coldStepsLimit||e.lastSkillShiftProb>=i.shiftProbThreshold;throw new Error(`Unknown horizonMode: ${String(i.horizonMode)}`)}generateEncounter(e,t,n=null,i){const r=typeof performance<"u"?performance.now():Date.now(),a=this.candidateGenerator.generate(t,n);if(a.valid.length===0)throw new Error(`No valid compositions for region '${t.region.region_id}'.`);const o=this.selectorConfig,l=this.getOrCreateBelief(e),c=l.behaviourVector,h=l.behaviourUncertainty,d=l.pSkill,{predMat:u,rfStdMat:m,totStdMat:_}=this.getRegionTables(a.valid,l,t),v=l.gridC.length,p=new Float64Array(v);let f=0;for(let se=0;se<v;se++){const he=Zt(.22+.63*l.gridC[se],t.region.min_difficulty,t.region.max_difficulty);p[se]=he,f+=d[se]*he}const g=o.wB*(1-h),{qdVec:y,overVec:x}=this.vectorizedQdAndOverload(u,m,_,p,d),T=this.coverageCounts(t.history),w=a.valid.length,A=a.valid.map(se=>se.toCountVector(this.archOrder)),C=new Float64Array(w),E=new Float64Array(w),M=new Float64Array(w),P=new Float64Array(w);for(let se=0;se<w;se++)C[se]=Zl(a.valid[se],this.library,c),E[se]=this.constraintEngine.validate(a.valid[se],t).softAffinity,M[se]=$s.concaveDiversity(A[se],T),P[se]=o.wD*y[se]+g*C[se]+o.wN*M[se]+o.wC*E[se]+o.wB*h*.5;const B=[];let z=1/0;for(let se=0;se<w;se++)x[se]<z&&(z=x[se]),x[se]<=o.alphaOverload&&B.push(se);const X=B.length,Y=w-X,W=X===0,Z=W?Array.from({length:w},(se,he)=>he).filter(se=>x[se]<=z+.025):B,V=new Float64Array(w),te=new Float64Array(w),ue=new Float64Array(w);for(let se=0;se<w;se++){let he=0,Ce=0;for(let Ie=0;Ie<v;Ie++)he+=u[se][Ie]*d[Ie],Ce+=m[se][Ie]*m[se][Ie]*d[Ie];let xe=0;for(let Ie=0;Ie<v;Ie++){const ge=u[se][Ie]-he;xe+=ge*ge*d[Ie]}V[se]=he,te[se]=xe,ue[se]=Ce}const be=new Float64Array(w),Ue=new Float64Array(w),je=this.shouldActivateH2(l,te,Z),q=je?2:1;if(je){const se=[...Z].sort((he,Ce)=>-(P[he]+.15*Math.sqrt(Math.max(0,te[he])))- -(P[Ce]+.15*Math.sqrt(Math.max(0,te[Ce])))).slice(0,o.lookaheadTopM);for(const he of se){const Ce=V[he];let xe=0;for(let k=0;k<v;k++)xe+=_[he][k]*_[he][k]*d[k];const Ie=Math.sqrt(Math.max(1e-5,te[he]+xe)),ge=new Float64Array(this.archOrder.length);for(let k=0;k<ge.length;k++)ge[k]=o.historyDecay*T[k]+A[he][k];const R=new Float64Array(w),S=new Float64Array(w);for(let k=0;k<w;k++)R[k]=$s.concaveDiversity(A[k],ge),S[k]=o.wD*y[k]+g*C[k]+o.wN*R[k]+o.wC*E[k]+o.wB*h*.5;let N=-1/0;if(W)for(const k of Z)S[k]>N&&(N=S[k]);else for(const k of B)S[k]>N&&(N=S[k]);let $=0;for(let k=0;k<3;k++){const Se=Zt(Ce+Qc[k]*Ie,.01,.99),re=l.simulateHypotheticalSkillPosterior(Se,u[he],_[he],!0),{qdVec:pe,overVec:He}=this.vectorizedQdAndOverload(u,m,_,p,re);let Q=!1,fe=1/0;for(let Me=0;Me<w;Me++)He[Me]<fe&&(fe=He[Me]),He[Me]<=o.alphaOverload&&(Q=!0);let Ee=-1/0;for(let Me=0;Me<w;Me++){if(!(Q?He[Me]<=o.alphaOverload:He[Me]<=fe+.025))continue;const Ve=o.wD*pe[Me]+g*C[Me]+o.wN*R[Me]+o.wC*E[Me]+o.wB*h*.5;Ve>Ee&&(Ee=Ve)}$+=eh[k]*Ee}const K=Math.max(0,$-N);be[he]=o.lookaheadGamma*K,Ue[he]=K}}const ee=new Float64Array(w);for(let se=0;se<w;se++)ee[se]=P[se]+be[se];const ye=se=>Math.round(se*1e7)/1e7,ie=se=>Math.round(se*1e6)/1e6;let le=Z[0];for(let se=1;se<Z.length;se++){const he=Z[se],Ce=le,xe=ye(ee[he]),Ie=ye(ee[Ce]);if(xe>Ie)le=he;else if(xe===Ie){const ge=-ie(x[he]),R=-ie(x[Ce]);(ge>R||ge===R&&a.valid[he].signature>a.valid[Ce].signature)&&(le=he)}}if(n!==null&&Z.length>1){const se=ee[le],he=Z.filter(Ce=>se-ee[Ce]<=o.tieEpsilon);he.length>1&&(le=he[Math.floor(ql(n)()*he.length)])}const Ae=a.valid[le],[ze,st]=l.credibleInterval(.05),Ge=(typeof performance<"u"?performance.now():Date.now())-r,lt=i??`enc_${Math.random().toString(16).slice(2,14)}`,L=Object.entries(Ae.counts).map(([se,he])=>`${se}x${he}`).join(", ");return{encounter_id:lt,region_id:t.region.region_id,spawn_zone_id:t.spawnZoneId,composition:{...Ae.counts},faction_assignment:{...Ae.factionAssignment},composition_signature:Ae.signature,total_enemies:Ae.totalEnemies,predicted_difficulty:V[le],baseline_difficulty:Ki(Ae,this.library,t),target_difficulty:f,difficulty_uncertainty:Math.sqrt(Math.max(0,te[le]+ue[le])),difficulty_suitability:y[le],behavioural_suitability:C[le],novelty_score:M[le],context_score:E[le],total_score:ee[le],tail_risk:x[le],safe_pool_size:X,rejected_unsafe_count:Y,safety_fallback_triggered:W,lookahead_voi:Ue[le],lookahead_horizon_used:q,posterior_entropy:l.posteriorEntropyNormalized,skill_mean:l.skillMean,skill_std:l.skillStd,skill_ci_low:ze,skill_ci_high:st,skill_shift_prob:l.lastSkillShiftProb,style_shift_prob:l.lastStyleShiftProb,behaviour_estimate:l.behaviourVector,behaviour_uncertainty:h,generation_latency_ms:Ge,algorithm_version:this.algorithmVersion,selection_explanation:`${this.algorithmVersion} (H=${q}, ${W?"FALLBACK":`SAFE ${X}/${w}`}) [${L}]: E[Qd]=${y[le].toFixed(3)}, R_over=${x[le].toFixed(3)}, VoI=${Ue[le]>=0?"+":""}${Ue[le].toFixed(4)}, theta=${l.skillMean.toFixed(2)}+/-${l.skillStd.toFixed(2)}.`,is_fallback:!1}}updateFromTelemetry(e,t,n,i){const r=this.getOrCreateBelief(e);r.updatePlaystyle(i,!0);const a=r.behaviourVector,{muGrid:o,totSigGrid:l}=this.oodWrapper.predictSingleGrid(t,n,a.aggressive,a.defensive,a.resource_conscious,r.gridC);return r.updateSkill(i,o,l,!0),r}}const th={scout:{archetype_id:"scout",display_name:"Outrider Scout",difficulty_weight:.18,combat_role:"skirmisher_flanker",max_health:70,attack_damage:11,movement_speed:5.4,attack_range:2.2,attack_cooldown:1.4,detection_radius:16,allowed_regions:["northern_forest","rocky_mountains","village_outskirts"],factions:["forest_raiders","wild_stalkers","iron_clans","militia_deserters"],behaviour_config:{aggression:.72,flank_tendency:.85,guard_tendency:.15,dodge_tendency:.65},preferred_terrain:"temperate_forest",mobility:.9},guard:{archetype_id:"guard",display_name:"Vanguard Guard",difficulty_weight:.28,combat_role:"frontline_guard",max_health:115,attack_damage:15,movement_speed:3.8,attack_range:2.4,attack_cooldown:1.4,detection_radius:16,allowed_regions:["northern_forest","rocky_mountains","ancient_ruins","village_outskirts"],factions:["forest_raiders","iron_clans","mountain_watch","ruin_sentinels","militia_deserters"],behaviour_config:{aggression:.45,flank_tendency:.25,guard_tendency:.8,dodge_tendency:.2},preferred_terrain:"alpine_highland",mobility:.5},elite:{archetype_id:"elite",display_name:"Oathbreaker Elite",difficulty_weight:.42,combat_role:"heavy_tank",max_health:185,attack_damage:24,movement_speed:3.5,attack_range:2.8,attack_cooldown:1.4,detection_radius:16,allowed_regions:["northern_forest","rocky_mountains","ancient_ruins"],factions:["wild_stalkers","iron_clans","ruin_sentinels","oathbound_order"],behaviour_config:{aggression:.7,flank_tendency:.3,guard_tendency:.6,dodge_tendency:.35},preferred_terrain:"monolithic_ruins",mobility:.45},commander:{archetype_id:"commander",display_name:"Warband Commander",difficulty_weight:.56,combat_role:"tactical_commander",max_health:240,attack_damage:28,movement_speed:4.1,attack_range:3,attack_cooldown:1.4,detection_radius:16,allowed_regions:["rocky_mountains","ancient_ruins"],factions:["iron_clans","oathbound_order"],behaviour_config:{aggression:.62,flank_tendency:.4,guard_tendency:.65,dodge_tendency:.45,command_aura:.85},preferred_terrain:"alpine_highland",mobility:.55}};class nh{map;constructor(e=th){this.map=new Map(Object.entries(e))}register(e){this.map.set(e.archetype_id,e)}has(e){return this.map.has(e)}get(e){const t=this.map.get(e);if(!t)throw new Error(`Unknown archetype_id: ${e}`);return t}listIds(){return Array.from(this.map.keys()).sort()}}const $r={aggressive:.5,defensive:.5,balanced:.5,evasive:.5,resource_conscious:.5};class ih{constructor(e,t,n=.48,i=.45,r=.18){this.library=e,this.mlModel=t,this.targetStrain=n,this.gainK=i,this.suitabilitySigma=r,this.constraintEngine=new za(e),this.candidateGenerator=new Yl(e,this.constraintEngine)}algorithmVersion="baseline-continuous-dda-v1";constraintEngine;candidateGenerator;targets=new Map;skills=new Map;behaviours=new Map;obsCounts=new Map;resetPlayer(e){this.targets.set(e,.5),this.skills.set(e,.5),this.behaviours.set(e,{...$r}),this.obsCounts.set(e,0)}getTarget(e){return this.targets.get(e)??.5}getSkillEstimate(e){return this.skills.get(e)??.5}generateEncounter(e,t,n=null,i){const r=typeof performance<"u"?performance.now():Date.now(),a=this.candidateGenerator.generate(t,n),o=this.getTarget(e),l=Zt(o,t.region.min_difficulty,t.region.max_difficulty),c=this.getSkillEstimate(e),h=this.behaviours.get(e)??$r;let d=a.valid[0],u=1/0,m=.5,_=.08;for(const x of a.valid){let T,w;if(this.mlModel){const C=Ha(x,this.library,c,h.aggressive,h.defensive,h.resource_conscious,t,this.mlModel.archetypeOrder),E=this.mlModel.predictOne(C);T=E.mu,w=E.std}else T=Ki(x,this.library,t),w=.04+.06*(x.uniqueArchetypes/Math.max(this.library.listIds().length,1));const A=Math.abs(T-l);(A<u||A===u&&x.signature<d.signature)&&(u=A,d=x,m=T,_=w)}const v=m-l,p=Math.exp(-(v*v)/(2*this.suitabilitySigma*this.suitabilitySigma)),f=Zl(d,this.library,h),g=this.constraintEngine.validate(d,t).softAffinity,y=(typeof performance<"u"?performance.now():Date.now())-r;return{encounter_id:i??`enc_dda_${Math.random().toString(16).slice(2,12)}`,region_id:t.region.region_id,spawn_zone_id:t.spawnZoneId,composition:{...d.counts},faction_assignment:{...d.factionAssignment},composition_signature:d.signature,total_enemies:d.totalEnemies,predicted_difficulty:m,baseline_difficulty:Ki(d,this.library,t),target_difficulty:l,difficulty_uncertainty:_,difficulty_suitability:p,behavioural_suitability:f,novelty_score:0,context_score:g,total_score:p,tail_risk:0,safe_pool_size:a.valid.length,rejected_unsafe_count:0,safety_fallback_triggered:!1,lookahead_voi:0,lookahead_horizon_used:1,posterior_entropy:1,skill_mean:c,skill_std:.18,skill_ci_low:Zt(c-.25,.05,.95),skill_ci_high:Zt(c+.25,.05,.95),skill_shift_prob:0,style_shift_prob:0,behaviour_estimate:{...h},behaviour_uncertainty:1,generation_latency_ms:y,algorithm_version:this.algorithmVersion,selection_explanation:`Continuous scalar DDA matching target=${l.toFixed(2)}.`,is_fallback:!1}}updateFromTelemetry(e,t){const n=Ba(t),i=this.getTarget(e),r=Zt(i+this.gainK*(this.targetStrain-n),.15,.9);return this.targets.set(e,r),this.skills.set(e,Zt((r-.22)/.63,.05,.95)),this.obsCounts.set(e,(this.obsCounts.get(e)??0)+1),r}}function sh(s,e){const t={guard:1,scout:1};return{encounter_id:`fallback_${Math.random().toString(16).slice(2,10)}`,region_id:s,spawn_zone_id:e,composition:t,faction_assignment:{guard:"forest_raiders",scout:"forest_raiders"},composition_signature:"guard:1|scout:1",total_enemies:2,predicted_difficulty:.35,baseline_difficulty:.29,target_difficulty:.5,difficulty_uncertainty:.145,difficulty_suitability:.6,behavioural_suitability:.6,novelty_score:0,context_score:.5,total_score:.6,tail_risk:0,safe_pool_size:1,rejected_unsafe_count:0,safety_fallback_triggered:!1,lookahead_voi:0,lookahead_horizon_used:1,posterior_entropy:1,skill_mean:.5,skill_std:.26,skill_ci_low:.05,skill_ci_high:.95,skill_shift_prob:0,style_shift_prob:0,behaviour_estimate:{...$r},behaviour_uncertainty:1,generation_latency_ms:0,algorithm_version:"offline-fallback",selection_explanation:"OFFLINE FALLBACK: Model failed to load; spawned static guard:1|scout:1 squad.",is_fallback:!0}}class rh{constructor(e,t,n){this.mlModel=e,this.library=t,this.knownArchetypes=new Set(e?e.archetypeOrder:[]),this.heuristicBaseSigma=n?.heuristicBaseSigma??e?.ood.heuristic_base_sigma??.145,this.oodZThreshold=n?.oodZThreshold??e?.ood.ood_z_threshold??2.2,this.oodInflationSlope=n?.oodInflationSlope??e?.ood.ood_inflation_slope??.045,this.ctxMean=n?.ctxMean??e?.ood.ctx_mean??null,this.ctxStd=n?.ctxStd??e?.ood.ctx_std??null}knownArchetypes;heuristicBaseSigma;oodZThreshold;oodInflationSlope;ctxMean;ctxStd;structuralOodPenalty(e){if(!this.mlModel||!this.ctxMean||!this.ctxStd)return 0;const t=this.mlModel.archetypeOrder.length,n=[...e.slice(t,t+5),...e.slice(e.length-5)];let i=0;for(let o=0;o<n.length;o++){const l=Math.abs(n[o]-this.ctxMean[o])/this.ctxStd[o];i+=l*l}const r=Math.sqrt(i/n.length),a=Math.max(0,r-this.oodZThreshold);return this.oodInflationSlope*a}predictRegionTables(e,t,n,i,r,a){const o=e.length,l=a.length;if(!this.mlModel){const _=[],v=[],p=[];for(let f=0;f<o;f++){const g=Ki(e[f],this.library,t),y=new Float64Array(l),x=new Float64Array(l),T=new Float64Array(l);for(let w=0;w<l;w++)y[w]=Zt(g*(1.2-.5*a[w]),.05,.95),x[w]=this.heuristicBaseSigma*.78,T[w]=this.heuristicBaseSigma;_.push(y),v.push(x),p.push(T)}return{predMat:_,rfStdMat:v,totStdMat:p}}const c=[],h=[];for(let _=0;_<o;_++)Object.keys(e[_].counts).every(p=>this.knownArchetypes.has(p))?c.push(_):h.push(_);const d=new Array(o),u=new Array(o),m=new Array(o);if(c.length>0){const _=c.map(p=>e[p]),v=this.mlModel.precomputeRegionTable(_,t,this.library,n,i,r,a);for(let p=0;p<c.length;p++){const f=c[p],g=Ha(e[f],this.library,.5,n,i,r,t,this.mlModel.archetypeOrder),y=this.structuralOodPenalty(g),x=y*y;if(x>0)for(let T=0;T<l;T++)v.rfStdMat[p][T]=Math.sqrt(v.rfStdMat[p][T]**2+x),v.totStdMat[p][T]=Math.sqrt(v.totStdMat[p][T]**2+x);d[f]=v.predMat[p],u[f]=v.rfStdMat[p],m[f]=v.totStdMat[p]}}for(const _ of h){const v=Ki(e[_],this.library,t),p=new Float64Array(l),f=new Float64Array(l),g=new Float64Array(l);for(let y=0;y<l;y++)p[y]=Zt(v*(1.2-.5*a[y]),.05,.95),f[y]=this.heuristicBaseSigma*.78,g[y]=this.heuristicBaseSigma;d[_]=p,u[_]=f,m[_]=g}return{predMat:d,rfStdMat:u,totStdMat:m}}predictSingleGrid(e,t,n,i,r,a){const o=this.predictRegionTables([e],t,n,i,r,a);return{muGrid:o.predMat[0],totSigGrid:o.totStdMat[0]}}}let os=null;function ah(){return os||(os=(async()=>{const[e,t]=await Promise.all([fetch("./data/difficulty_model_v3.json"),fetch("./data/difficulty_model_v1.json")]);if(!e.ok||!t.ok)throw new Error(`Failed to fetch exported RF models (v3=${e.status}, v1=${t.status})`);const n=await e.json(),i=await t.json(),r=new nh,a=new jc,o=new Zc(n),l=new Kc(i),c=new rh(o,r);return{library:r,regions:a,modelV3:o,modelV1:l,oodWrapper:c}})(),os)}function So(s,e){if(!e||s==="offline_fallback")return{algorithmId:"offline_fallback",resetPlayer:()=>{},generate:(i,r)=>sh(r.region.region_id,r.spawnZoneId),update:()=>({skillMean:.5,skillStd:.26,ciLow:.05,ciHigh:.95,skillShiftProb:0,styleShiftProb:0,behaviour:{aggressive:.5,defensive:.5,balanced:.5,evasive:.5,resource_conscious:.5}})};if(s==="continuous_dda"){const i=new ih(e.library,e.modelV1);return{algorithmId:s,resetPlayer:r=>i.resetPlayer(r),generate:(r,a,o,l)=>i.generateEncounter(r,a,o,l),update:(r,a,o,l)=>{i.updateFromTelemetry(r,l);const c=i.getSkillEstimate(r);return{skillMean:c,skillStd:.18,ciLow:Math.max(.05,c-.25),ciHigh:Math.min(.95,c+.25),skillShiftProb:0,styleShiftProb:0,behaviour:qc(l)}}}}const t=s==="caper_h1"?Jc:Va,n=new $s(e.library,e.oodWrapper,t,{preserveAnchor:!0,anchorMinLogWeight:-7.5},s==="caper_h1"?"caper-matched-h1":"caper-bhbrs-v0.4.0");return{algorithmId:s,resetPlayer:i=>n.resetPlayer(i),generate:(i,r,a,o)=>n.generateEncounter(i,r,a,o),update:(i,r,a,o)=>{const c=n.updateFromTelemetry(i,r,a,o).snapshot();return{skillMean:c.skillMean,skillStd:c.skillStd,ciLow:c.ciLow,ciHigh:c.ciHigh,skillShiftProb:c.skillShiftProb,styleShiftProb:c.styleShiftProb,behaviour:c.behaviour}}}}function Kl(s){if(s==null)return"";const e=String(s);return/[",\r\n]/.test(e)?`"${e.replace(/"/g,'""')}"`:e}function oh(s){const t=[["participant_id","session_id","study_tier","is_automated_test","condition_order","session_status","block_index","encounter_index_in_block","condition_id","algorithm_id","algorithm_version","encounter_id","region_id","composition_signature","total_enemies","completed","abandoned","player_survived","combat_duration_sec","damage_dealt","damage_received","damage_mitigated","offensive_actions","defensive_actions","evasive_actions","resources_consumed","resources_available","enemies_defeated","predicted_difficulty","target_difficulty","experienced_strain","overload_flag","difficulty_uncertainty","tail_risk","safe_pool_size","rejected_unsafe_count","safety_fallback_triggered","lookahead_horizon_used","lookahead_voi","novelty_score","generation_latency_ms","skill_mean_before","skill_std_before","skill_mean_after","skill_std_after","skill_ci_low_after","skill_ci_high_after","skill_shift_prob_after","style_shift_prob_after","beh_aggressive","beh_defensive","beh_balanced","beh_evasive","beh_resource_conscious","perceived_challenge_rating","is_fallback","recorded_at"].join(",")];for(const n of s)for(const i of n.encounters){const r=i.telemetry;t.push([n.participant_id,n.session_id,n.study_tier,n.is_automated_test,n.condition_order??"",n.status,i.block_index,i.encounter_index_in_block,i.condition_id,i.algorithm_id,i.algorithm_version,i.encounter_id,i.region_id,i.composition_signature,i.total_enemies,r.completed,r.abandoned,r.player_survived,r.combat_duration_sec.toFixed(4),r.damage_dealt.toFixed(2),r.damage_received.toFixed(2),r.damage_mitigated.toFixed(2),r.offensive_actions,r.defensive_actions,r.evasive_actions,r.resources_consumed.toFixed(2),r.resources_available.toFixed(2),r.enemies_defeated,i.predicted_difficulty.toFixed(6),i.target_difficulty.toFixed(6),i.experienced_strain.toFixed(6),i.overload_flag,i.difficulty_uncertainty.toFixed(6),i.tail_risk.toFixed(6),i.safe_pool_size,i.rejected_unsafe_count,i.safety_fallback_triggered,i.lookahead_horizon_used,i.lookahead_voi.toFixed(6),i.novelty_score.toFixed(6),i.generation_latency_ms.toFixed(3),i.skill_mean_before.toFixed(6),i.skill_std_before.toFixed(6),i.skill_mean_after.toFixed(6),i.skill_std_after.toFixed(6),i.skill_ci_low_after.toFixed(6),i.skill_ci_high_after.toFixed(6),i.skill_shift_prob_after.toFixed(6),i.style_shift_prob_after.toFixed(6),i.behaviour_after.aggressive.toFixed(4),i.behaviour_after.defensive.toFixed(4),i.behaviour_after.balanced.toFixed(4),i.behaviour_after.evasive.toFixed(4),i.behaviour_after.resource_conscious.toFixed(4),i.perceived_challenge_rating??"",i.is_fallback,i.recorded_at].map(Kl).join(","))}return t.join(`\r
`)}function lh(s){const t=[["participant_id","session_id","study_tier","condition_order","questionnaire_id","questionnaire_version","block_index","condition_id","response_duration_sec","submitted_at","subscales_json","responses_json"].join(",")];for(const n of s)for(const i of n.questionnaires)t.push([n.participant_id,n.session_id,n.study_tier,n.condition_order??"",i.questionnaire_id,i.questionnaire_version,i.block_index??"",i.condition_id??"",i.response_duration_sec.toFixed(2),i.submitted_at,JSON.stringify(i.subscales),JSON.stringify(i.responses)].map(Kl).join(","));return t.join(`\r
`)}function Ys(s,e,t="application/json;charset=utf-8"){const n=new Blob([e],{type:t}),i=URL.createObjectURL(n),r=document.createElement("a");r.href=i,r.download=s,document.body.appendChild(r),r.click(),r.remove(),window.setTimeout(()=>URL.revokeObjectURL(i),1e3)}function bo(s){const e=`caper_${s.study_tier}_${s.participant_id}_${s.session_id}.json`;Ys(e,JSON.stringify(s,null,2),"application/json;charset=utf-8")}function ch(s,e="consolidated"){const t={schema_version:"caper-web-bundle-v1.0",exported_at:new Date().toISOString(),session_count:s.length,tiers_present:Array.from(new Set(s.map(n=>n.study_tier))),sessions:s};Ys(`caper_${e}_${new Date().toISOString().slice(0,10)}.json`,JSON.stringify(t,null,2))}const hh="caper_web_db",dh=1,Ln="sessions",Ga="caper_session_";function Wa(){return typeof indexedDB>"u"?Promise.resolve(null):new Promise(s=>{try{const e=indexedDB.open(hh,dh);e.onupgradeneeded=()=>{const t=e.result;t.objectStoreNames.contains(Ln)||t.createObjectStore(Ln,{keyPath:"session_id"}).createIndex("study_tier","study_tier",{unique:!1})},e.onsuccess=()=>s(e.result),e.onerror=()=>s(null)}catch{s(null)}})}function lr(s){try{localStorage.setItem(`${Ga}${s.session_id}`,JSON.stringify(s))}catch{}}function cr(){const s=[];try{for(let e=0;e<localStorage.length;e++){const t=localStorage.key(e);if(t&&t.startsWith(Ga)){const n=localStorage.getItem(t);n&&s.push(JSON.parse(n))}}}catch{}return s}function hr(s){try{localStorage.removeItem(`${Ga}${s}`)}catch{}}async function kn(s){const e=await Wa();if(!e){lr(s);return}await new Promise(t=>{try{const n=e.transaction(Ln,"readwrite");n.objectStore(Ln).put(s),n.oncomplete=()=>t(),n.onerror=()=>{lr(s),t()}}catch{lr(s),t()}})}async function Jl(s){const e=await Wa(),n=[...e?await new Promise(i=>{try{const a=e.transaction(Ln,"readonly").objectStore(Ln).getAll();a.onsuccess=()=>i(a.result??[]),a.onerror=()=>i(cr())}catch{i(cr())}}):cr()].sort((i,r)=>(r.started_at||"").localeCompare(i.started_at||""));return s?n.filter(i=>i.study_tier===s):n}async function Ql(s){const e=await Wa();if(!e){hr(s);return}await new Promise(t=>{try{const n=e.transaction(Ln,"readwrite");n.objectStore(Ln).delete(s),n.oncomplete=()=>t(),n.onerror=()=>{hr(s),t()}}catch{hr(s),t()}})}function yn(s){return s.length?s.reduce((e,t)=>e+t,0)/s.length:0}function uh(s,e){if(!s.length)return 0;const t=[...s].sort((i,r)=>i-r),n=Math.min(t.length-1,Math.max(0,Math.floor(e/100*(t.length-1))));return t[n]}function Tn(s){return s.replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]??e)}function Eo(s,e,t,n){const u=Math.max(2,...s.map(y=>y.values.length)),m=y=>38+y/Math.max(1,u-1)*468,_=y=>16+(1-Math.max(0,Math.min(1,(y-e)/Math.max(1e-6,t-e))))*146;let v="";for(let y=0;y<=4;y++){const x=e+(t-e)*y/4,T=_(x);v+=`<line x1="38" y1="${T}" x2="506" y2="${T}" stroke="rgba(148,163,184,0.18)" stroke-width="1"/>`,v+=`<text x="32" y="${T+4}" fill="#94a3b8" font-size="10" text-anchor="end">${x.toFixed(2)}</text>`}let p="";if(n&&n.low.length>1&&n.high.length===n.low.length){const y=n.high.map((T,w)=>`${m(w).toFixed(1)},${_(T).toFixed(1)}`).join(" "),x=[...n.low].reverse().map((T,w)=>`${m(n.low.length-1-w).toFixed(1)},${_(T).toFixed(1)}`).join(" ");p=`<polygon points="${y} ${x}" fill="${n.color}" opacity="0.22"/>`}const f=s.filter(y=>y.values.length>0).map(y=>{const x=y.values.map((w,A)=>`${A===0?"M":"L"}${m(A).toFixed(1)},${_(w).toFixed(1)}`).join(" "),T=y.values.map((w,A)=>`<circle cx="${m(A).toFixed(1)}" cy="${_(w).toFixed(1)}" r="3" fill="${y.color}"/>`).join("");return`<path d="${x}" fill="none" stroke="${y.color}" stroke-width="2.2" ${y.dashed?'stroke-dasharray="5,4"':""}/>${T}`}).join(""),g=s.map((y,x)=>`<g transform="translate(${38+x*145}, 182)"><rect x="0" y="-7" width="10" height="3" fill="${y.color}"/><text x="14" y="-3" fill="#cbd5e1" font-size="10">${Tn(y.label)}</text></g>`).join("");return`<svg viewBox="0 0 520 190" class="dash-svg">${v}${p}${f}${g}</svg>`}function wo(s,e){const n=Math.max(120,s.length*36+24),i=138,a=480-i-64,o=Math.max(.01,...s.map(c=>c.value)),l=s.map((c,h)=>{const d=16+h*36,u=Math.max(2,Math.max(0,c.value)/o*a);return`
        <text x="${i-10}" y="${d+15}" fill="#e2e8f0" font-size="11" text-anchor="end">${Tn(c.label)}</text>
        <rect x="${i}" y="${d+3}" width="${a}" height="16" rx="4" fill="rgba(148,163,184,0.14)"/>
        <rect x="${i}" y="${d+3}" width="${u.toFixed(1)}" height="16" rx="4" fill="${c.color}"/>
        <text x="${i+u+8}" y="${d+15}" fill="#cbd5e1" font-size="11">${c.fmt??c.value.toFixed(3)}</text>
      `}).join("");return`<svg viewBox="0 0 480 ${n}" class="dash-svg">${l}</svg>`}class fh{constructor(e){this.onBackToMenu=e,this.element=document.createElement("div"),this.element.className="dash-shell"}element;sessions=[];activeTier="formal";selectedSessionId="ALL";async open(){this.sessions=await Jl(),this.sessions.some(e=>e.study_tier==="formal")||(this.sessions.some(e=>e.study_tier==="pilot")?this.activeTier="pilot":this.sessions.some(e=>e.study_tier==="free_play")?this.activeTier="free_play":this.sessions.some(e=>e.study_tier==="automated_test")&&(this.activeTier="automated_test")),this.render()}filteredSessions(){const e=this.sessions.filter(t=>t.study_tier===this.activeTier);return this.selectedSessionId==="ALL"?e:e.filter(t=>t.session_id===this.selectedSessionId)}async importFiles(e){if(!e||!e.length)return"";let t=0,n=0;const i=new Set(this.sessions.map(r=>r.session_id));for(const r of Array.from(e))try{const a=JSON.parse(await r.text()),o="sessions"in a&&Array.isArray(a.sessions)?a.sessions:[a];for(const l of o){if(!l||!l.session_id||!Array.isArray(l.encounters)){n+=1;continue}i.has(l.session_id)?n+=1:(this.sessions.push(l),i.add(l.session_id),t+=1,t===1&&(this.activeTier=l.study_tier))}}catch{n+=1}return this.selectedSessionId="ALL",this.render(),`Imported ${t} session(s)${n?`, skipped ${n} duplicate/invalid`:""}.`}render(e=""){const t={formal:this.sessions.filter(g=>g.study_tier==="formal").length,pilot:this.sessions.filter(g=>g.study_tier==="pilot").length,free_play:this.sessions.filter(g=>g.study_tier==="free_play").length,automated_test:this.sessions.filter(g=>g.study_tier==="automated_test").length},n=this.sessions.filter(g=>g.study_tier===this.activeTier),i=this.filteredSessions(),r=i.flatMap(g=>g.encounters),a=i.flatMap(g=>g.questionnaires),o=r.length?r.filter(g=>g.telemetry.completed&&g.telemetry.player_survived).length/r.length:0,l=r.length?r.filter(g=>g.overload_flag).length/r.length:0,c=r.length?yn(r.map(g=>Math.abs(g.predicted_difficulty-g.experienced_strain))):0,h=r.length?new Set(r.map(g=>g.composition_signature)).size/r.length:0,d=yn(r.map(g=>g.generation_latency_ms)),u=uh(r.map(g=>g.generation_latency_ms),95),m=r.length?r.filter(g=>g.lookahead_horizon_used===2).length/r.length:0,_=["Condition_A","Condition_B","Condition_C"].map(g=>{const y=r.filter(T=>T.condition_id===g),x=a.filter(T=>T.condition_id===g&&T.questionnaire_id==="post_block_fss_imi");return{cid:g,n:y.length,mae:y.length?yn(y.map(T=>Math.abs(T.predicted_difficulty-T.experienced_strain))):0,overload:y.length?y.filter(T=>T.overload_flag).length/y.length:0,completion:y.length?y.filter(T=>T.telemetry.completed&&T.telemetry.player_survived).length/y.length:0,latency:y.length?yn(y.map(T=>T.generation_latency_ms)):0,diversity:y.length?new Set(y.map(T=>T.composition_signature)).size/y.length:0,fssFlow:x.length?yn(x.map(T=>Number(T.subscales.fss_flow_composite??0))):null,imiEnjoy:x.length?yn(x.map(T=>Number(T.subscales.imi_enjoyment??0))):null,imiComp:x.length?yn(x.map(T=>Number(T.subscales.imi_competence??0))):null,imiPress:x.length?yn(x.map(T=>Number(T.subscales.imi_pressure??0))):null}}),v=this.activeTier!=="formal",p=r.slice(0,60),f=p.map(g=>`
        <tr>
          <td>${g.block_index}.${g.encounter_index_in_block+1}</td>
          <td>${Tn(g.condition_id)}</td>
          <td>${Tn(g.region_id.replace(/_/g," "))}</td>
          <td><code>${Tn(g.composition_signature)}</code></td>
          <td>${g.predicted_difficulty.toFixed(2)}</td>
          <td>${g.experienced_strain.toFixed(2)}</td>
          <td>${g.skill_mean_after.toFixed(2)}</td>
          <td>H=${g.lookahead_horizon_used}</td>
          <td>${g.overload_flag?'<span class="pill-warn">Yes</span>':"No"}</td>
          <td>${g.generation_latency_ms.toFixed(2)} ms</td>
          <td>${g.perceived_challenge_rating??"—"}</td>
        </tr>`).join("");this.element.innerHTML=`
      <header class="dash-header">
        <div>
          <div class="study-eyebrow">CAPER Research Console · Client-Side Only</div>
          <h1>Researcher Dashboard</h1>
        </div>
        <div class="dash-header-actions">
          <label class="btn-secondary file-btn">
            Import Session JSON(s)
            <input type="file" id="dashImportInput" accept=".json,application/json" multiple hidden />
          </label>
          <button class="btn-ghost" id="dashRefresh">Reload Local</button>
          <button class="btn-ghost" id="dashBack">Back to Menu</button>
        </div>
      </header>

      <div class="dash-tier-bar">
        <div class="tier-tabs">
          ${["formal","pilot","free_play","automated_test"].map(g=>`<button class="tier-tab ${this.activeTier===g?"active":""}" data-tier="${g}">${g.replace("_"," ").toUpperCase()} (${t[g]})</button>`).join("")}
        </div>
        <div class="tier-right">
          <select id="dashSessionSelect" class="input-field compact">
            <option value="ALL">All ${n.length} session(s) in tier</option>
            ${n.map(g=>`<option value="${Tn(g.session_id)}" ${this.selectedSessionId===g.session_id?"selected":""}>${Tn(g.participant_id)} · ${g.encounters.length} enc · ${g.status}</option>`).join("")}
          </select>
        </div>
      </div>

      <div class="study-notice ${v?"warn":"ok"}">
        ${v?`<strong>Tier Segregation Active:</strong> Viewing <code>${this.activeTier}</code> data only. Informal/pilot/free-play/automated records are strictly excluded from the <code>formal</code> research tier.`:"<strong>Formal Research Tier:</strong> Only sessions explicitly created after researcher confirmation of institutional ethics approval appear here. No human data is fabricated."}
        ${e?` <em>${Tn(e)}</em>`:""}
      </div>

      <div class="dash-exports">
        <button class="btn-secondary" id="expJson" ${i.length?"":"disabled"}>Export Consolidated JSON</button>
        <button class="btn-secondary" id="expEncCsv" ${r.length?"":"disabled"}>Export Encounters CSV</button>
        <button class="btn-secondary" id="expQCsv" ${a.length?"":"disabled"}>Export Questionnaires CSV</button>
        ${this.selectedSessionId!=="ALL"?'<button class="btn-danger" id="delSessionBtn">Delete Selected Local Session</button>':""}
      </div>

      ${i.length?`
          <div class="kpi-grid">
            <div class="kpi-card"><label>Sessions</label><strong>${i.length}</strong></div>
            <div class="kpi-card"><label>Encounters</label><strong>${r.length}</strong></div>
            <div class="kpi-card"><label>Completion Rate</label><strong>${(o*100).toFixed(1)}%</strong></div>
            <div class="kpi-card"><label>Empirical Overload</label><strong>${(l*100).toFixed(1)}%</strong></div>
            <div class="kpi-card"><label>Pred-Strain MAE</label><strong>${c.toFixed(3)}</strong></div>
            <div class="kpi-card"><label>Unique Squad Ratio</label><strong>${(h*100).toFixed(1)}%</strong></div>
            <div class="kpi-card"><label>Mean / p95 Latency</label><strong>${d.toFixed(2)} / ${u.toFixed(2)} ms</strong></div>
            <div class="kpi-card"><label>H=2 Lookahead Rate</label><strong>${(m*100).toFixed(1)}%</strong></div>
          </div>

          <div class="chart-grid">
            <div class="chart-card">
              <h3>Difficulty Adaptation (Predicted vs Target vs Experienced)</h3>
              ${Eo([{label:"Predicted Diff",color:"#38bdf8",values:p.map(g=>g.predicted_difficulty)},{label:"Target Diff",color:"#fbbf24",values:p.map(g=>g.target_difficulty),dashed:!0},{label:"Observed Strain",color:"#f87171",values:p.map(g=>g.experienced_strain)}],0,1)}
            </div>
            <div class="chart-card">
              <h3>Estimated Skill Progression (with 95% Credible Band)</h3>
              ${Eo([{label:"Skill Posterior Mean",color:"#34d399",values:p.map(g=>g.skill_mean_after)}],0,1,{low:p.map(g=>g.skill_ci_low_after),high:p.map(g=>g.skill_ci_high_after),color:"#34d399"})}
            </div>
            <div class="chart-card">
              <h3>Condition Comparison — Prediction MAE (Lower is Better)</h3>
              ${wo([{label:"Condition A (DDA)",value:_[0].mae,color:"#94a3b8"},{label:"Condition B (H=1)",value:_[1].mae,color:"#38bdf8"},{label:"Condition C (H=2)",value:_[2].mae,color:"#34d399"}])}
            </div>
            <div class="chart-card">
              <h3>Condition Comparison — Mean Decision Latency (ms)</h3>
              ${wo([{label:"Condition A (DDA)",value:_[0].latency,color:"#94a3b8",fmt:`${_[0].latency.toFixed(2)} ms`},{label:"Condition B (H=1)",value:_[1].latency,color:"#38bdf8",fmt:`${_[1].latency.toFixed(2)} ms`},{label:"Condition C (H=2)",value:_[2].latency,color:"#34d399",fmt:`${_[2].latency.toFixed(2)} ms`}])}
            </div>
          </div>

          <div class="table-card">
            <h3>Condition Summary &amp; Questionnaire Subscales</h3>
            <table>
              <thead>
                <tr>
                  <th>Condition</th><th>n</th><th>Completion</th><th>Overload</th><th>MAE</th><th>Diversity</th>
                  <th>FSS Flow (1–9)</th><th>IMI Enjoy (1–7)</th><th>IMI Comp (1–7)</th><th>IMI Press (1–7)</th>
                </tr>
              </thead>
              <tbody>
                ${_.map(g=>`
                    <tr>
                      <td><strong>${g.cid}</strong></td>
                      <td>${g.n}</td>
                      <td>${g.n?`${(g.completion*100).toFixed(1)}%`:"—"}</td>
                      <td>${g.n?`${(g.overload*100).toFixed(1)}%`:"—"}</td>
                      <td>${g.n?g.mae.toFixed(3):"—"}</td>
                      <td>${g.n?`${(g.diversity*100).toFixed(1)}%`:"—"}</td>
                      <td>${g.fssFlow!==null?g.fssFlow.toFixed(2):"—"}</td>
                      <td>${g.imiEnjoy!==null?g.imiEnjoy.toFixed(2):"—"}</td>
                      <td>${g.imiComp!==null?g.imiComp.toFixed(2):"—"}</td>
                      <td>${g.imiPress!==null?g.imiPress.toFixed(2):"—"}</td>
                    </tr>`).join("")}
              </tbody>
            </table>
          </div>

          <div class="table-card">
            <h3>Encounter Timeline (showing up to 60 of ${r.length})</h3>
            <div class="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Step</th><th>Condition</th><th>Region</th><th>Composition</th><th>Pred</th><th>Strain</th>
                    <th>Skill After</th><th>Horizon</th><th>Overload</th><th>Latency</th><th>Rating</th>
                  </tr>
                </thead>
                <tbody>${f}</tbody>
              </table>
            </div>
          </div>
        `:`<div class="empty-card">
            <h3>No sessions in <code>${this.activeTier}</code> tier yet</h3>
            <p>Play Free Play, run a Pilot Test session, or import exported JSON session files above to inspect analytics.</p>
          </div>`}
    `,this.element.querySelector("#dashBack").addEventListener("click",()=>this.onBackToMenu()),this.element.querySelector("#dashRefresh").addEventListener("click",async()=>{await this.open()}),this.element.querySelector("#dashImportInput").addEventListener("change",async g=>{const y=await this.importFiles(g.currentTarget.files);y&&this.render(y)}),this.element.querySelectorAll("[data-tier]").forEach(g=>{g.addEventListener("click",()=>{this.activeTier=g.dataset.tier,this.selectedSessionId="ALL",this.render()})}),this.element.querySelector("#dashSessionSelect")?.addEventListener("change",g=>{this.selectedSessionId=g.currentTarget.value,this.render()}),this.element.querySelector("#expJson")?.addEventListener("click",()=>ch(i,this.activeTier)),this.element.querySelector("#expEncCsv")?.addEventListener("click",()=>Ys(`caper_${this.activeTier}_encounters.csv`,oh(i),"text/csv;charset=utf-8")),this.element.querySelector("#expQCsv")?.addEventListener("click",()=>Ys(`caper_${this.activeTier}_questionnaires.csv`,lh(i),"text/csv;charset=utf-8")),this.element.querySelector("#delSessionBtn")?.addEventListener("click",async()=>{const g=this.selectedSessionId;await Ql(g),this.sessions=this.sessions.filter(y=>y.session_id!==g),this.selectedSessionId="ALL",this.render("Deleted local session.")})}}/**
 * @license
 * Copyright 2010-2024 Three.js Authors
 * SPDX-License-Identifier: MIT
 */const Xa="172",ph=0,To=1,mh=2,ec=1,tc=2,fn=3,Dn=0,At=1,Lt=2,Rn=0,Ei=1,Ao=2,Ro=3,Co=4,gh=5,Yn=100,_h=101,vh=102,yh=103,xh=104,Mh=200,Sh=201,bh=202,Eh=203,Yr=204,jr=205,wh=206,Th=207,Ah=208,Rh=209,Ch=210,Ph=211,Lh=212,Dh=213,Ih=214,Zr=0,Kr=1,Jr=2,Ai=3,Qr=4,ea=5,ta=6,na=7,qa=0,Uh=1,Fh=2,Cn=0,Nh=1,kh=2,Oh=3,nc=4,Bh=5,zh=6,Hh=7,ic=300,Ri=301,Ci=302,ia=303,sa=304,tr=306,Ji=1e3,Kn=1001,ra=1002,Jt=1003,Vh=1004,ls=1005,rn=1006,dr=1007,Jn=1008,vn=1009,sc=1010,rc=1011,Qi=1012,$a=1013,ei=1014,pn=1015,es=1016,Ya=1017,ja=1018,Pi=1020,ac=35902,oc=1021,lc=1022,Kt=1023,cc=1024,hc=1025,wi=1026,Li=1027,dc=1028,Za=1029,uc=1030,Ka=1031,Ja=1033,Os=33776,Bs=33777,zs=33778,Hs=33779,aa=35840,oa=35841,la=35842,ca=35843,ha=36196,da=37492,ua=37496,fa=37808,pa=37809,ma=37810,ga=37811,_a=37812,va=37813,ya=37814,xa=37815,Ma=37816,Sa=37817,ba=37818,Ea=37819,wa=37820,Ta=37821,Vs=36492,Aa=36494,Ra=36495,fc=36283,Ca=36284,Pa=36285,La=36286,Gh=3200,Wh=3201,Qa=0,Xh=1,An="",xt="srgb",Di="srgb-linear",js="linear",et="srgb",si=7680,Po=519,qh=512,$h=513,Yh=514,pc=515,jh=516,Zh=517,Kh=518,Jh=519,Da=35044,Lo="300 es",mn=2e3,Zs=2001;class Fi{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});const n=this._listeners;n[e]===void 0&&(n[e]=[]),n[e].indexOf(t)===-1&&n[e].push(t)}hasEventListener(e,t){if(this._listeners===void 0)return!1;const n=this._listeners;return n[e]!==void 0&&n[e].indexOf(t)!==-1}removeEventListener(e,t){if(this._listeners===void 0)return;const i=this._listeners[e];if(i!==void 0){const r=i.indexOf(t);r!==-1&&i.splice(r,1)}}dispatchEvent(e){if(this._listeners===void 0)return;const n=this._listeners[e.type];if(n!==void 0){e.target=this;const i=n.slice(0);for(let r=0,a=i.length;r<a;r++)i[r].call(this,e);e.target=null}}}const wt=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"],ur=Math.PI/180,Ia=180/Math.PI;function Pn(){const s=Math.random()*4294967295|0,e=Math.random()*4294967295|0,t=Math.random()*4294967295|0,n=Math.random()*4294967295|0;return(wt[s&255]+wt[s>>8&255]+wt[s>>16&255]+wt[s>>24&255]+"-"+wt[e&255]+wt[e>>8&255]+"-"+wt[e>>16&15|64]+wt[e>>24&255]+"-"+wt[t&63|128]+wt[t>>8&255]+"-"+wt[t>>16&255]+wt[t>>24&255]+wt[n&255]+wt[n>>8&255]+wt[n>>16&255]+wt[n>>24&255]).toLowerCase()}function We(s,e,t){return Math.max(e,Math.min(t,s))}function Qh(s,e){return(s%e+e)%e}function fr(s,e,t){return(1-t)*s+t*e}function sn(s,e){switch(e.constructor){case Float32Array:return s;case Uint32Array:return s/4294967295;case Uint16Array:return s/65535;case Uint8Array:return s/255;case Int32Array:return Math.max(s/2147483647,-1);case Int16Array:return Math.max(s/32767,-1);case Int8Array:return Math.max(s/127,-1);default:throw new Error("Invalid component type.")}}function tt(s,e){switch(e.constructor){case Float32Array:return s;case Uint32Array:return Math.round(s*4294967295);case Uint16Array:return Math.round(s*65535);case Uint8Array:return Math.round(s*255);case Int32Array:return Math.round(s*2147483647);case Int16Array:return Math.round(s*32767);case Int8Array:return Math.round(s*127);default:throw new Error("Invalid component type.")}}class De{constructor(e=0,t=0){De.prototype.isVector2=!0,this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){const t=this.x,n=this.y,i=e.elements;return this.x=i[0]*t+i[3]*n+i[6],this.y=i[1]*t+i[4]*n+i[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=We(this.x,e.x,t.x),this.y=We(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=We(this.x,e,t),this.y=We(this.y,e,t),this}clampLength(e,t){const n=this.length();return this.divideScalar(n||1).multiplyScalar(We(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){const t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;const n=this.dot(e)/t;return Math.acos(We(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){const t=this.x-e.x,n=this.y-e.y;return t*t+n*n}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){const n=Math.cos(t),i=Math.sin(t),r=this.x-e.x,a=this.y-e.y;return this.x=r*n-a*i+e.x,this.y=r*i+a*n+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}}class Ne{constructor(e,t,n,i,r,a,o,l,c){Ne.prototype.isMatrix3=!0,this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,n,i,r,a,o,l,c)}set(e,t,n,i,r,a,o,l,c){const h=this.elements;return h[0]=e,h[1]=i,h[2]=o,h[3]=t,h[4]=r,h[5]=l,h[6]=n,h[7]=a,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){const t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],this}extractBasis(e,t,n){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(e){const t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){const n=e.elements,i=t.elements,r=this.elements,a=n[0],o=n[3],l=n[6],c=n[1],h=n[4],d=n[7],u=n[2],m=n[5],_=n[8],v=i[0],p=i[3],f=i[6],g=i[1],y=i[4],x=i[7],T=i[2],w=i[5],A=i[8];return r[0]=a*v+o*g+l*T,r[3]=a*p+o*y+l*w,r[6]=a*f+o*x+l*A,r[1]=c*v+h*g+d*T,r[4]=c*p+h*y+d*w,r[7]=c*f+h*x+d*A,r[2]=u*v+m*g+_*T,r[5]=u*p+m*y+_*w,r[8]=u*f+m*x+_*A,this}multiplyScalar(e){const t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){const e=this.elements,t=e[0],n=e[1],i=e[2],r=e[3],a=e[4],o=e[5],l=e[6],c=e[7],h=e[8];return t*a*h-t*o*c-n*r*h+n*o*l+i*r*c-i*a*l}invert(){const e=this.elements,t=e[0],n=e[1],i=e[2],r=e[3],a=e[4],o=e[5],l=e[6],c=e[7],h=e[8],d=h*a-o*c,u=o*l-h*r,m=c*r-a*l,_=t*d+n*u+i*m;if(_===0)return this.set(0,0,0,0,0,0,0,0,0);const v=1/_;return e[0]=d*v,e[1]=(i*c-h*n)*v,e[2]=(o*n-i*a)*v,e[3]=u*v,e[4]=(h*t-i*l)*v,e[5]=(i*r-o*t)*v,e[6]=m*v,e[7]=(n*l-c*t)*v,e[8]=(a*t-n*r)*v,this}transpose(){let e;const t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){const t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,n,i,r,a,o){const l=Math.cos(r),c=Math.sin(r);return this.set(n*l,n*c,-n*(l*a+c*o)+a+e,-i*c,i*l,-i*(-c*a+l*o)+o+t,0,0,1),this}scale(e,t){return this.premultiply(pr.makeScale(e,t)),this}rotate(e){return this.premultiply(pr.makeRotation(-e)),this}translate(e,t){return this.premultiply(pr.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){const t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,n,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){const t=this.elements,n=e.elements;for(let i=0;i<9;i++)if(t[i]!==n[i])return!1;return!0}fromArray(e,t=0){for(let n=0;n<9;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){const n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e}clone(){return new this.constructor().fromArray(this.elements)}}const pr=new Ne;function mc(s){for(let e=s.length-1;e>=0;--e)if(s[e]>=65535)return!0;return!1}function Ks(s){return document.createElementNS("http://www.w3.org/1999/xhtml",s)}function ed(){const s=Ks("canvas");return s.style.display="block",s}const Do={};function Si(s){s in Do||(Do[s]=!0,console.warn(s))}function td(s,e,t){return new Promise(function(n,i){function r(){switch(s.clientWaitSync(e,s.SYNC_FLUSH_COMMANDS_BIT,0)){case s.WAIT_FAILED:i();break;case s.TIMEOUT_EXPIRED:setTimeout(r,t);break;default:n()}}setTimeout(r,t)})}function nd(s){const e=s.elements;e[2]=.5*e[2]+.5*e[3],e[6]=.5*e[6]+.5*e[7],e[10]=.5*e[10]+.5*e[11],e[14]=.5*e[14]+.5*e[15]}function id(s){const e=s.elements;e[11]===-1?(e[10]=-e[10]-1,e[14]=-e[14]):(e[10]=-e[10],e[14]=-e[14]+1)}const Io=new Ne().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Uo=new Ne().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function sd(){const s={enabled:!0,workingColorSpace:Di,spaces:{},convert:function(i,r,a){return this.enabled===!1||r===a||!r||!a||(this.spaces[r].transfer===et&&(i.r=gn(i.r),i.g=gn(i.g),i.b=gn(i.b)),this.spaces[r].primaries!==this.spaces[a].primaries&&(i.applyMatrix3(this.spaces[r].toXYZ),i.applyMatrix3(this.spaces[a].fromXYZ)),this.spaces[a].transfer===et&&(i.r=Ti(i.r),i.g=Ti(i.g),i.b=Ti(i.b))),i},fromWorkingColorSpace:function(i,r){return this.convert(i,this.workingColorSpace,r)},toWorkingColorSpace:function(i,r){return this.convert(i,r,this.workingColorSpace)},getPrimaries:function(i){return this.spaces[i].primaries},getTransfer:function(i){return i===An?js:this.spaces[i].transfer},getLuminanceCoefficients:function(i,r=this.workingColorSpace){return i.fromArray(this.spaces[r].luminanceCoefficients)},define:function(i){Object.assign(this.spaces,i)},_getMatrix:function(i,r,a){return i.copy(this.spaces[r].toXYZ).multiply(this.spaces[a].fromXYZ)},_getDrawingBufferColorSpace:function(i){return this.spaces[i].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(i=this.workingColorSpace){return this.spaces[i].workingColorSpaceConfig.unpackColorSpace}},e=[.64,.33,.3,.6,.15,.06],t=[.2126,.7152,.0722],n=[.3127,.329];return s.define({[Di]:{primaries:e,whitePoint:n,transfer:js,toXYZ:Io,fromXYZ:Uo,luminanceCoefficients:t,workingColorSpaceConfig:{unpackColorSpace:xt},outputColorSpaceConfig:{drawingBufferColorSpace:xt}},[xt]:{primaries:e,whitePoint:n,transfer:et,toXYZ:Io,fromXYZ:Uo,luminanceCoefficients:t,outputColorSpaceConfig:{drawingBufferColorSpace:xt}}}),s}const Ye=sd();function gn(s){return s<.04045?s*.0773993808:Math.pow(s*.9478672986+.0521327014,2.4)}function Ti(s){return s<.0031308?s*12.92:1.055*Math.pow(s,.41666)-.055}let ri;class rd{static getDataURL(e){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>"u")return e.src;let t;if(e instanceof HTMLCanvasElement)t=e;else{ri===void 0&&(ri=Ks("canvas")),ri.width=e.width,ri.height=e.height;const n=ri.getContext("2d");e instanceof ImageData?n.putImageData(e,0,0):n.drawImage(e,0,0,e.width,e.height),t=ri}return t.width>2048||t.height>2048?(console.warn("THREE.ImageUtils.getDataURL: Image converted to jpg for performance reasons",e),t.toDataURL("image/jpeg",.6)):t.toDataURL("image/png")}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){const t=Ks("canvas");t.width=e.width,t.height=e.height;const n=t.getContext("2d");n.drawImage(e,0,0,e.width,e.height);const i=n.getImageData(0,0,e.width,e.height),r=i.data;for(let a=0;a<r.length;a++)r[a]=gn(r[a]/255)*255;return n.putImageData(i,0,0),t}else if(e.data){const t=e.data.slice(0);for(let n=0;n<t.length;n++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[n]=Math.floor(gn(t[n]/255)*255):t[n]=gn(t[n]);return{data:t,width:e.width,height:e.height}}else return console.warn("THREE.ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}}let ad=0;class gc{constructor(e=null){this.isSource=!0,Object.defineProperty(this,"id",{value:ad++}),this.uuid=Pn(),this.data=e,this.dataReady=!0,this.version=0}set needsUpdate(e){e===!0&&this.version++}toJSON(e){const t=e===void 0||typeof e=="string";if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];const n={uuid:this.uuid,url:""},i=this.data;if(i!==null){let r;if(Array.isArray(i)){r=[];for(let a=0,o=i.length;a<o;a++)i[a].isDataTexture?r.push(mr(i[a].image)):r.push(mr(i[a]))}else r=mr(i);n.url=r}return t||(e.images[this.uuid]=n),n}}function mr(s){return typeof HTMLImageElement<"u"&&s instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&s instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&s instanceof ImageBitmap?rd.getDataURL(s):s.data?{data:Array.from(s.data),width:s.width,height:s.height,type:s.data.constructor.name}:(console.warn("THREE.Texture: Unable to serialize Texture."),{})}let od=0;class Dt extends Fi{constructor(e=Dt.DEFAULT_IMAGE,t=Dt.DEFAULT_MAPPING,n=Kn,i=Kn,r=rn,a=Jn,o=Kt,l=vn,c=Dt.DEFAULT_ANISOTROPY,h=An){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:od++}),this.uuid=Pn(),this.name="",this.source=new gc(e),this.mipmaps=[],this.mapping=t,this.channel=0,this.wrapS=n,this.wrapT=i,this.magFilter=r,this.minFilter=a,this.anisotropy=c,this.format=o,this.internalFormat=null,this.type=l,this.offset=new De(0,0),this.repeat=new De(1,1),this.center=new De(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Ne,this.generateMipmaps=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.pmremVersion=0}get image(){return this.source.data}set image(e=null){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}toJSON(e){const t=e===void 0||typeof e=="string";if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];const n={metadata:{version:4.6,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),t||(e.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==ic)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case Ji:e.x=e.x-Math.floor(e.x);break;case Kn:e.x=e.x<0?0:1;break;case ra:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x=e.x-Math.floor(e.x);break}if(e.y<0||e.y>1)switch(this.wrapT){case Ji:e.y=e.y-Math.floor(e.y);break;case Kn:e.y=e.y<0?0:1;break;case ra:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y=e.y-Math.floor(e.y);break}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}}Dt.DEFAULT_IMAGE=null;Dt.DEFAULT_MAPPING=ic;Dt.DEFAULT_ANISOTROPY=1;class dt{constructor(e=0,t=0,n=0,i=1){dt.prototype.isVector4=!0,this.x=e,this.y=t,this.z=n,this.w=i}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,n,i){return this.x=e,this.y=t,this.z=n,this.w=i,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){const t=this.x,n=this.y,i=this.z,r=this.w,a=e.elements;return this.x=a[0]*t+a[4]*n+a[8]*i+a[12]*r,this.y=a[1]*t+a[5]*n+a[9]*i+a[13]*r,this.z=a[2]*t+a[6]*n+a[10]*i+a[14]*r,this.w=a[3]*t+a[7]*n+a[11]*i+a[15]*r,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){this.w=2*Math.acos(e.w);const t=Math.sqrt(1-e.w*e.w);return t<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/t,this.y=e.y/t,this.z=e.z/t),this}setAxisAngleFromRotationMatrix(e){let t,n,i,r;const l=e.elements,c=l[0],h=l[4],d=l[8],u=l[1],m=l[5],_=l[9],v=l[2],p=l[6],f=l[10];if(Math.abs(h-u)<.01&&Math.abs(d-v)<.01&&Math.abs(_-p)<.01){if(Math.abs(h+u)<.1&&Math.abs(d+v)<.1&&Math.abs(_+p)<.1&&Math.abs(c+m+f-3)<.1)return this.set(1,0,0,0),this;t=Math.PI;const y=(c+1)/2,x=(m+1)/2,T=(f+1)/2,w=(h+u)/4,A=(d+v)/4,C=(_+p)/4;return y>x&&y>T?y<.01?(n=0,i=.707106781,r=.707106781):(n=Math.sqrt(y),i=w/n,r=A/n):x>T?x<.01?(n=.707106781,i=0,r=.707106781):(i=Math.sqrt(x),n=w/i,r=C/i):T<.01?(n=.707106781,i=.707106781,r=0):(r=Math.sqrt(T),n=A/r,i=C/r),this.set(n,i,r,t),this}let g=Math.sqrt((p-_)*(p-_)+(d-v)*(d-v)+(u-h)*(u-h));return Math.abs(g)<.001&&(g=1),this.x=(p-_)/g,this.y=(d-v)/g,this.z=(u-h)/g,this.w=Math.acos((c+m+f-1)/2),this}setFromMatrixPosition(e){const t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=We(this.x,e.x,t.x),this.y=We(this.y,e.y,t.y),this.z=We(this.z,e.z,t.z),this.w=We(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=We(this.x,e,t),this.y=We(this.y,e,t),this.z=We(this.z,e,t),this.w=We(this.w,e,t),this}clampLength(e,t){const n=this.length();return this.divideScalar(n||1).multiplyScalar(We(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this.w=e.w+(t.w-e.w)*n,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}}class ld extends Fi{constructor(e=1,t=1,n={}){super(),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=1,this.scissor=new dt(0,0,e,t),this.scissorTest=!1,this.viewport=new dt(0,0,e,t);const i={width:e,height:t,depth:1};n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:rn,depthBuffer:!0,stencilBuffer:!1,resolveDepthBuffer:!0,resolveStencilBuffer:!0,depthTexture:null,samples:0,count:1},n);const r=new Dt(i,n.mapping,n.wrapS,n.wrapT,n.magFilter,n.minFilter,n.format,n.type,n.anisotropy,n.colorSpace);r.flipY=!1,r.generateMipmaps=n.generateMipmaps,r.internalFormat=n.internalFormat,this.textures=[];const a=n.count;for(let o=0;o<a;o++)this.textures[o]=r.clone(),this.textures[o].isRenderTargetTexture=!0,this.textures[o].renderTarget=this;this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&(this._depthTexture.renderTarget=null),e!==null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,n=1){if(this.width!==e||this.height!==t||this.depth!==n){this.width=e,this.height=t,this.depth=n;for(let i=0,r=this.textures.length;i<r;i++)this.textures[i].image.width=e,this.textures[i].image.height=t,this.textures[i].image.depth=n;this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let n=0,i=e.textures.length;n<i;n++)this.textures[n]=e.textures[n].clone(),this.textures[n].isRenderTargetTexture=!0,this.textures[n].renderTarget=this;const t=Object.assign({},e.texture.image);return this.texture.source=new gc(t),this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,e.depthTexture!==null&&(this.depthTexture=e.depthTexture.clone()),this.samples=e.samples,this}dispose(){this.dispatchEvent({type:"dispose"})}}class ti extends ld{constructor(e=1,t=1,n={}){super(e,t,n),this.isWebGLRenderTarget=!0}}class _c extends Dt{constructor(e=null,t=1,n=1,i=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:n,depth:i},this.magFilter=Jt,this.minFilter=Jt,this.wrapR=Kn,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}}class cd extends Dt{constructor(e=null,t=1,n=1,i=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:n,depth:i},this.magFilter=Jt,this.minFilter=Jt,this.wrapR=Kn,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}}class ts{constructor(e=0,t=0,n=0,i=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=n,this._w=i}static slerpFlat(e,t,n,i,r,a,o){let l=n[i+0],c=n[i+1],h=n[i+2],d=n[i+3];const u=r[a+0],m=r[a+1],_=r[a+2],v=r[a+3];if(o===0){e[t+0]=l,e[t+1]=c,e[t+2]=h,e[t+3]=d;return}if(o===1){e[t+0]=u,e[t+1]=m,e[t+2]=_,e[t+3]=v;return}if(d!==v||l!==u||c!==m||h!==_){let p=1-o;const f=l*u+c*m+h*_+d*v,g=f>=0?1:-1,y=1-f*f;if(y>Number.EPSILON){const T=Math.sqrt(y),w=Math.atan2(T,f*g);p=Math.sin(p*w)/T,o=Math.sin(o*w)/T}const x=o*g;if(l=l*p+u*x,c=c*p+m*x,h=h*p+_*x,d=d*p+v*x,p===1-o){const T=1/Math.sqrt(l*l+c*c+h*h+d*d);l*=T,c*=T,h*=T,d*=T}}e[t]=l,e[t+1]=c,e[t+2]=h,e[t+3]=d}static multiplyQuaternionsFlat(e,t,n,i,r,a){const o=n[i],l=n[i+1],c=n[i+2],h=n[i+3],d=r[a],u=r[a+1],m=r[a+2],_=r[a+3];return e[t]=o*_+h*d+l*m-c*u,e[t+1]=l*_+h*u+c*d-o*m,e[t+2]=c*_+h*m+o*u-l*d,e[t+3]=h*_-o*d-l*u-c*m,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,n,i){return this._x=e,this._y=t,this._z=n,this._w=i,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){const n=e._x,i=e._y,r=e._z,a=e._order,o=Math.cos,l=Math.sin,c=o(n/2),h=o(i/2),d=o(r/2),u=l(n/2),m=l(i/2),_=l(r/2);switch(a){case"XYZ":this._x=u*h*d+c*m*_,this._y=c*m*d-u*h*_,this._z=c*h*_+u*m*d,this._w=c*h*d-u*m*_;break;case"YXZ":this._x=u*h*d+c*m*_,this._y=c*m*d-u*h*_,this._z=c*h*_-u*m*d,this._w=c*h*d+u*m*_;break;case"ZXY":this._x=u*h*d-c*m*_,this._y=c*m*d+u*h*_,this._z=c*h*_+u*m*d,this._w=c*h*d-u*m*_;break;case"ZYX":this._x=u*h*d-c*m*_,this._y=c*m*d+u*h*_,this._z=c*h*_-u*m*d,this._w=c*h*d+u*m*_;break;case"YZX":this._x=u*h*d+c*m*_,this._y=c*m*d+u*h*_,this._z=c*h*_-u*m*d,this._w=c*h*d-u*m*_;break;case"XZY":this._x=u*h*d-c*m*_,this._y=c*m*d-u*h*_,this._z=c*h*_+u*m*d,this._w=c*h*d+u*m*_;break;default:console.warn("THREE.Quaternion: .setFromEuler() encountered an unknown order: "+a)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){const n=t/2,i=Math.sin(n);return this._x=e.x*i,this._y=e.y*i,this._z=e.z*i,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(e){const t=e.elements,n=t[0],i=t[4],r=t[8],a=t[1],o=t[5],l=t[9],c=t[2],h=t[6],d=t[10],u=n+o+d;if(u>0){const m=.5/Math.sqrt(u+1);this._w=.25/m,this._x=(h-l)*m,this._y=(r-c)*m,this._z=(a-i)*m}else if(n>o&&n>d){const m=2*Math.sqrt(1+n-o-d);this._w=(h-l)/m,this._x=.25*m,this._y=(i+a)/m,this._z=(r+c)/m}else if(o>d){const m=2*Math.sqrt(1+o-n-d);this._w=(r-c)/m,this._x=(i+a)/m,this._y=.25*m,this._z=(l+h)/m}else{const m=2*Math.sqrt(1+d-n-o);this._w=(a-i)/m,this._x=(r+c)/m,this._y=(l+h)/m,this._z=.25*m}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let n=e.dot(t)+1;return n<Number.EPSILON?(n=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=n):(this._x=0,this._y=-e.z,this._z=e.y,this._w=n)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=n),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(We(this.dot(e),-1,1)))}rotateTowards(e,t){const n=this.angleTo(e);if(n===0)return this;const i=Math.min(1,t/n);return this.slerp(e,i),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){const n=e._x,i=e._y,r=e._z,a=e._w,o=t._x,l=t._y,c=t._z,h=t._w;return this._x=n*h+a*o+i*c-r*l,this._y=i*h+a*l+r*o-n*c,this._z=r*h+a*c+n*l-i*o,this._w=a*h-n*o-i*l-r*c,this._onChangeCallback(),this}slerp(e,t){if(t===0)return this;if(t===1)return this.copy(e);const n=this._x,i=this._y,r=this._z,a=this._w;let o=a*e._w+n*e._x+i*e._y+r*e._z;if(o<0?(this._w=-e._w,this._x=-e._x,this._y=-e._y,this._z=-e._z,o=-o):this.copy(e),o>=1)return this._w=a,this._x=n,this._y=i,this._z=r,this;const l=1-o*o;if(l<=Number.EPSILON){const m=1-t;return this._w=m*a+t*this._w,this._x=m*n+t*this._x,this._y=m*i+t*this._y,this._z=m*r+t*this._z,this.normalize(),this}const c=Math.sqrt(l),h=Math.atan2(c,o),d=Math.sin((1-t)*h)/c,u=Math.sin(t*h)/c;return this._w=a*d+this._w*u,this._x=n*d+this._x*u,this._y=i*d+this._y*u,this._z=r*d+this._z*u,this._onChangeCallback(),this}slerpQuaternions(e,t,n){return this.copy(e).slerp(t,n)}random(){const e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),n=Math.random(),i=Math.sqrt(1-n),r=Math.sqrt(n);return this.set(i*Math.sin(e),i*Math.cos(e),r*Math.sin(t),r*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}}class I{constructor(e=0,t=0,n=0){I.prototype.isVector3=!0,this.x=e,this.y=t,this.z=n}set(e,t,n){return n===void 0&&(n=this.z),this.x=e,this.y=t,this.z=n,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(Fo.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(Fo.setFromAxisAngle(e,t))}applyMatrix3(e){const t=this.x,n=this.y,i=this.z,r=e.elements;return this.x=r[0]*t+r[3]*n+r[6]*i,this.y=r[1]*t+r[4]*n+r[7]*i,this.z=r[2]*t+r[5]*n+r[8]*i,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){const t=this.x,n=this.y,i=this.z,r=e.elements,a=1/(r[3]*t+r[7]*n+r[11]*i+r[15]);return this.x=(r[0]*t+r[4]*n+r[8]*i+r[12])*a,this.y=(r[1]*t+r[5]*n+r[9]*i+r[13])*a,this.z=(r[2]*t+r[6]*n+r[10]*i+r[14])*a,this}applyQuaternion(e){const t=this.x,n=this.y,i=this.z,r=e.x,a=e.y,o=e.z,l=e.w,c=2*(a*i-o*n),h=2*(o*t-r*i),d=2*(r*n-a*t);return this.x=t+l*c+a*d-o*h,this.y=n+l*h+o*c-r*d,this.z=i+l*d+r*h-a*c,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){const t=this.x,n=this.y,i=this.z,r=e.elements;return this.x=r[0]*t+r[4]*n+r[8]*i,this.y=r[1]*t+r[5]*n+r[9]*i,this.z=r[2]*t+r[6]*n+r[10]*i,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=We(this.x,e.x,t.x),this.y=We(this.y,e.y,t.y),this.z=We(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=We(this.x,e,t),this.y=We(this.y,e,t),this.z=We(this.z,e,t),this}clampLength(e,t){const n=this.length();return this.divideScalar(n||1).multiplyScalar(We(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){const n=e.x,i=e.y,r=e.z,a=t.x,o=t.y,l=t.z;return this.x=i*l-r*o,this.y=r*a-n*l,this.z=n*o-i*a,this}projectOnVector(e){const t=e.lengthSq();if(t===0)return this.set(0,0,0);const n=e.dot(this)/t;return this.copy(e).multiplyScalar(n)}projectOnPlane(e){return gr.copy(this).projectOnVector(e),this.sub(gr)}reflect(e){return this.sub(gr.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){const t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;const n=this.dot(e)/t;return Math.acos(We(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){const t=this.x-e.x,n=this.y-e.y,i=this.z-e.z;return t*t+n*n+i*i}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,n){const i=Math.sin(t)*e;return this.x=i*Math.sin(n),this.y=Math.cos(t)*e,this.z=i*Math.cos(n),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,n){return this.x=e*Math.sin(t),this.y=n,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){const t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){const t=this.setFromMatrixColumn(e,0).length(),n=this.setFromMatrixColumn(e,1).length(),i=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=n,this.z=i,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){const e=Math.random()*Math.PI*2,t=Math.random()*2-1,n=Math.sqrt(1-t*t);return this.x=n*Math.cos(e),this.y=t,this.z=n*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}}const gr=new I,Fo=new ts;class ns{constructor(e=new I(1/0,1/0,1/0),t=new I(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t+=3)this.expandByPoint($t.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,n=e.count;t<n;t++)this.expandByPoint($t.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){const n=$t.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(n),this.max.copy(e).add(n),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);const n=e.geometry;if(n!==void 0){const r=n.getAttribute("position");if(t===!0&&r!==void 0&&e.isInstancedMesh!==!0)for(let a=0,o=r.count;a<o;a++)e.isMesh===!0?e.getVertexPosition(a,$t):$t.fromBufferAttribute(r,a),$t.applyMatrix4(e.matrixWorld),this.expandByPoint($t);else e.boundingBox!==void 0?(e.boundingBox===null&&e.computeBoundingBox(),cs.copy(e.boundingBox)):(n.boundingBox===null&&n.computeBoundingBox(),cs.copy(n.boundingBox)),cs.applyMatrix4(e.matrixWorld),this.union(cs)}const i=e.children;for(let r=0,a=i.length;r<a;r++)this.expandByObject(i[r],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return this.clampPoint(e.center,$t),$t.distanceToSquared(e.center)<=e.radius*e.radius}intersectsPlane(e){let t,n;return e.normal.x>0?(t=e.normal.x*this.min.x,n=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,n=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,n+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,n+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,n+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,n+=e.normal.z*this.min.z),t<=-e.constant&&n>=-e.constant}intersectsTriangle(e){if(this.isEmpty())return!1;this.getCenter(Oi),hs.subVectors(this.max,Oi),ai.subVectors(e.a,Oi),oi.subVectors(e.b,Oi),li.subVectors(e.c,Oi),xn.subVectors(oi,ai),Mn.subVectors(li,oi),On.subVectors(ai,li);let t=[0,-xn.z,xn.y,0,-Mn.z,Mn.y,0,-On.z,On.y,xn.z,0,-xn.x,Mn.z,0,-Mn.x,On.z,0,-On.x,-xn.y,xn.x,0,-Mn.y,Mn.x,0,-On.y,On.x,0];return!_r(t,ai,oi,li,hs)||(t=[1,0,0,0,1,0,0,0,1],!_r(t,ai,oi,li,hs))?!1:(ds.crossVectors(xn,Mn),t=[ds.x,ds.y,ds.z],_r(t,ai,oi,li,hs))}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,$t).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize($t).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()?this:(on[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),on[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),on[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),on[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),on[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),on[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),on[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),on[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(on),this)}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}}const on=[new I,new I,new I,new I,new I,new I,new I,new I],$t=new I,cs=new ns,ai=new I,oi=new I,li=new I,xn=new I,Mn=new I,On=new I,Oi=new I,hs=new I,ds=new I,Bn=new I;function _r(s,e,t,n,i){for(let r=0,a=s.length-3;r<=a;r+=3){Bn.fromArray(s,r);const o=i.x*Math.abs(Bn.x)+i.y*Math.abs(Bn.y)+i.z*Math.abs(Bn.z),l=e.dot(Bn),c=t.dot(Bn),h=n.dot(Bn);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>o)return!1}return!0}const hd=new ns,Bi=new I,vr=new I;class is{constructor(e=new I,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){const n=this.center;t!==void 0?n.copy(t):hd.setFromPoints(e).getCenter(n);let i=0;for(let r=0,a=e.length;r<a;r++)i=Math.max(i,n.distanceToSquared(e[r]));return this.radius=Math.sqrt(i),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){const t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){const n=this.center.distanceToSquared(e);return t.copy(e),n>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius=this.radius*e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;Bi.subVectors(e,this.center);const t=Bi.lengthSq();if(t>this.radius*this.radius){const n=Math.sqrt(t),i=(n-this.radius)*.5;this.center.addScaledVector(Bi,i/n),this.radius+=i}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(vr.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(Bi.copy(e.center).add(vr)),this.expandByPoint(Bi.copy(e.center).sub(vr))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}}const ln=new I,yr=new I,us=new I,Sn=new I,xr=new I,fs=new I,Mr=new I;class eo{constructor(e=new I,t=new I(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,ln)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);const n=t.dot(this.direction);return n<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){const t=ln.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(ln.copy(this.origin).addScaledVector(this.direction,t),ln.distanceToSquared(e))}distanceSqToSegment(e,t,n,i){yr.copy(e).add(t).multiplyScalar(.5),us.copy(t).sub(e).normalize(),Sn.copy(this.origin).sub(yr);const r=e.distanceTo(t)*.5,a=-this.direction.dot(us),o=Sn.dot(this.direction),l=-Sn.dot(us),c=Sn.lengthSq(),h=Math.abs(1-a*a);let d,u,m,_;if(h>0)if(d=a*l-o,u=a*o-l,_=r*h,d>=0)if(u>=-_)if(u<=_){const v=1/h;d*=v,u*=v,m=d*(d+a*u+2*o)+u*(a*d+u+2*l)+c}else u=r,d=Math.max(0,-(a*u+o)),m=-d*d+u*(u+2*l)+c;else u=-r,d=Math.max(0,-(a*u+o)),m=-d*d+u*(u+2*l)+c;else u<=-_?(d=Math.max(0,-(-a*r+o)),u=d>0?-r:Math.min(Math.max(-r,-l),r),m=-d*d+u*(u+2*l)+c):u<=_?(d=0,u=Math.min(Math.max(-r,-l),r),m=u*(u+2*l)+c):(d=Math.max(0,-(a*r+o)),u=d>0?r:Math.min(Math.max(-r,-l),r),m=-d*d+u*(u+2*l)+c);else u=a>0?-r:r,d=Math.max(0,-(a*u+o)),m=-d*d+u*(u+2*l)+c;return n&&n.copy(this.origin).addScaledVector(this.direction,d),i&&i.copy(yr).addScaledVector(us,u),m}intersectSphere(e,t){ln.subVectors(e.center,this.origin);const n=ln.dot(this.direction),i=ln.dot(ln)-n*n,r=e.radius*e.radius;if(i>r)return null;const a=Math.sqrt(r-i),o=n-a,l=n+a;return l<0?null:o<0?this.at(l,t):this.at(o,t)}intersectsSphere(e){return this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){const t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;const n=-(this.origin.dot(e.normal)+e.constant)/t;return n>=0?n:null}intersectPlane(e,t){const n=this.distanceToPlane(e);return n===null?null:this.at(n,t)}intersectsPlane(e){const t=e.distanceToPoint(this.origin);return t===0||e.normal.dot(this.direction)*t<0}intersectBox(e,t){let n,i,r,a,o,l;const c=1/this.direction.x,h=1/this.direction.y,d=1/this.direction.z,u=this.origin;return c>=0?(n=(e.min.x-u.x)*c,i=(e.max.x-u.x)*c):(n=(e.max.x-u.x)*c,i=(e.min.x-u.x)*c),h>=0?(r=(e.min.y-u.y)*h,a=(e.max.y-u.y)*h):(r=(e.max.y-u.y)*h,a=(e.min.y-u.y)*h),n>a||r>i||((r>n||isNaN(n))&&(n=r),(a<i||isNaN(i))&&(i=a),d>=0?(o=(e.min.z-u.z)*d,l=(e.max.z-u.z)*d):(o=(e.max.z-u.z)*d,l=(e.min.z-u.z)*d),n>l||o>i)||((o>n||n!==n)&&(n=o),(l<i||i!==i)&&(i=l),i<0)?null:this.at(n>=0?n:i,t)}intersectsBox(e){return this.intersectBox(e,ln)!==null}intersectTriangle(e,t,n,i,r){xr.subVectors(t,e),fs.subVectors(n,e),Mr.crossVectors(xr,fs);let a=this.direction.dot(Mr),o;if(a>0){if(i)return null;o=1}else if(a<0)o=-1,a=-a;else return null;Sn.subVectors(this.origin,e);const l=o*this.direction.dot(fs.crossVectors(Sn,fs));if(l<0)return null;const c=o*this.direction.dot(xr.cross(Sn));if(c<0||l+c>a)return null;const h=-o*Sn.dot(Mr);return h<0?null:this.at(h/a,r)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}}class at{constructor(e,t,n,i,r,a,o,l,c,h,d,u,m,_,v,p){at.prototype.isMatrix4=!0,this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,n,i,r,a,o,l,c,h,d,u,m,_,v,p)}set(e,t,n,i,r,a,o,l,c,h,d,u,m,_,v,p){const f=this.elements;return f[0]=e,f[4]=t,f[8]=n,f[12]=i,f[1]=r,f[5]=a,f[9]=o,f[13]=l,f[2]=c,f[6]=h,f[10]=d,f[14]=u,f[3]=m,f[7]=_,f[11]=v,f[15]=p,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new at().fromArray(this.elements)}copy(e){const t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],t[9]=n[9],t[10]=n[10],t[11]=n[11],t[12]=n[12],t[13]=n[13],t[14]=n[14],t[15]=n[15],this}copyPosition(e){const t=this.elements,n=e.elements;return t[12]=n[12],t[13]=n[13],t[14]=n[14],this}setFromMatrix3(e){const t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,n){return e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this}makeBasis(e,t,n){return this.set(e.x,t.x,n.x,0,e.y,t.y,n.y,0,e.z,t.z,n.z,0,0,0,0,1),this}extractRotation(e){const t=this.elements,n=e.elements,i=1/ci.setFromMatrixColumn(e,0).length(),r=1/ci.setFromMatrixColumn(e,1).length(),a=1/ci.setFromMatrixColumn(e,2).length();return t[0]=n[0]*i,t[1]=n[1]*i,t[2]=n[2]*i,t[3]=0,t[4]=n[4]*r,t[5]=n[5]*r,t[6]=n[6]*r,t[7]=0,t[8]=n[8]*a,t[9]=n[9]*a,t[10]=n[10]*a,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){const t=this.elements,n=e.x,i=e.y,r=e.z,a=Math.cos(n),o=Math.sin(n),l=Math.cos(i),c=Math.sin(i),h=Math.cos(r),d=Math.sin(r);if(e.order==="XYZ"){const u=a*h,m=a*d,_=o*h,v=o*d;t[0]=l*h,t[4]=-l*d,t[8]=c,t[1]=m+_*c,t[5]=u-v*c,t[9]=-o*l,t[2]=v-u*c,t[6]=_+m*c,t[10]=a*l}else if(e.order==="YXZ"){const u=l*h,m=l*d,_=c*h,v=c*d;t[0]=u+v*o,t[4]=_*o-m,t[8]=a*c,t[1]=a*d,t[5]=a*h,t[9]=-o,t[2]=m*o-_,t[6]=v+u*o,t[10]=a*l}else if(e.order==="ZXY"){const u=l*h,m=l*d,_=c*h,v=c*d;t[0]=u-v*o,t[4]=-a*d,t[8]=_+m*o,t[1]=m+_*o,t[5]=a*h,t[9]=v-u*o,t[2]=-a*c,t[6]=o,t[10]=a*l}else if(e.order==="ZYX"){const u=a*h,m=a*d,_=o*h,v=o*d;t[0]=l*h,t[4]=_*c-m,t[8]=u*c+v,t[1]=l*d,t[5]=v*c+u,t[9]=m*c-_,t[2]=-c,t[6]=o*l,t[10]=a*l}else if(e.order==="YZX"){const u=a*l,m=a*c,_=o*l,v=o*c;t[0]=l*h,t[4]=v-u*d,t[8]=_*d+m,t[1]=d,t[5]=a*h,t[9]=-o*h,t[2]=-c*h,t[6]=m*d+_,t[10]=u-v*d}else if(e.order==="XZY"){const u=a*l,m=a*c,_=o*l,v=o*c;t[0]=l*h,t[4]=-d,t[8]=c*h,t[1]=u*d+v,t[5]=a*h,t[9]=m*d-_,t[2]=_*d-m,t[6]=o*h,t[10]=v*d+u}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(dd,e,ud)}lookAt(e,t,n){const i=this.elements;return Nt.subVectors(e,t),Nt.lengthSq()===0&&(Nt.z=1),Nt.normalize(),bn.crossVectors(n,Nt),bn.lengthSq()===0&&(Math.abs(n.z)===1?Nt.x+=1e-4:Nt.z+=1e-4,Nt.normalize(),bn.crossVectors(n,Nt)),bn.normalize(),ps.crossVectors(Nt,bn),i[0]=bn.x,i[4]=ps.x,i[8]=Nt.x,i[1]=bn.y,i[5]=ps.y,i[9]=Nt.y,i[2]=bn.z,i[6]=ps.z,i[10]=Nt.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){const n=e.elements,i=t.elements,r=this.elements,a=n[0],o=n[4],l=n[8],c=n[12],h=n[1],d=n[5],u=n[9],m=n[13],_=n[2],v=n[6],p=n[10],f=n[14],g=n[3],y=n[7],x=n[11],T=n[15],w=i[0],A=i[4],C=i[8],E=i[12],M=i[1],P=i[5],B=i[9],z=i[13],X=i[2],Y=i[6],W=i[10],Z=i[14],V=i[3],te=i[7],ue=i[11],be=i[15];return r[0]=a*w+o*M+l*X+c*V,r[4]=a*A+o*P+l*Y+c*te,r[8]=a*C+o*B+l*W+c*ue,r[12]=a*E+o*z+l*Z+c*be,r[1]=h*w+d*M+u*X+m*V,r[5]=h*A+d*P+u*Y+m*te,r[9]=h*C+d*B+u*W+m*ue,r[13]=h*E+d*z+u*Z+m*be,r[2]=_*w+v*M+p*X+f*V,r[6]=_*A+v*P+p*Y+f*te,r[10]=_*C+v*B+p*W+f*ue,r[14]=_*E+v*z+p*Z+f*be,r[3]=g*w+y*M+x*X+T*V,r[7]=g*A+y*P+x*Y+T*te,r[11]=g*C+y*B+x*W+T*ue,r[15]=g*E+y*z+x*Z+T*be,this}multiplyScalar(e){const t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){const e=this.elements,t=e[0],n=e[4],i=e[8],r=e[12],a=e[1],o=e[5],l=e[9],c=e[13],h=e[2],d=e[6],u=e[10],m=e[14],_=e[3],v=e[7],p=e[11],f=e[15];return _*(+r*l*d-i*c*d-r*o*u+n*c*u+i*o*m-n*l*m)+v*(+t*l*m-t*c*u+r*a*u-i*a*m+i*c*h-r*l*h)+p*(+t*c*d-t*o*m-r*a*d+n*a*m+r*o*h-n*c*h)+f*(-i*o*h-t*l*d+t*o*u+i*a*d-n*a*u+n*l*h)}transpose(){const e=this.elements;let t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,n){const i=this.elements;return e.isVector3?(i[12]=e.x,i[13]=e.y,i[14]=e.z):(i[12]=e,i[13]=t,i[14]=n),this}invert(){const e=this.elements,t=e[0],n=e[1],i=e[2],r=e[3],a=e[4],o=e[5],l=e[6],c=e[7],h=e[8],d=e[9],u=e[10],m=e[11],_=e[12],v=e[13],p=e[14],f=e[15],g=d*p*c-v*u*c+v*l*m-o*p*m-d*l*f+o*u*f,y=_*u*c-h*p*c-_*l*m+a*p*m+h*l*f-a*u*f,x=h*v*c-_*d*c+_*o*m-a*v*m-h*o*f+a*d*f,T=_*d*l-h*v*l-_*o*u+a*v*u+h*o*p-a*d*p,w=t*g+n*y+i*x+r*T;if(w===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);const A=1/w;return e[0]=g*A,e[1]=(v*u*r-d*p*r-v*i*m+n*p*m+d*i*f-n*u*f)*A,e[2]=(o*p*r-v*l*r+v*i*c-n*p*c-o*i*f+n*l*f)*A,e[3]=(d*l*r-o*u*r-d*i*c+n*u*c+o*i*m-n*l*m)*A,e[4]=y*A,e[5]=(h*p*r-_*u*r+_*i*m-t*p*m-h*i*f+t*u*f)*A,e[6]=(_*l*r-a*p*r-_*i*c+t*p*c+a*i*f-t*l*f)*A,e[7]=(a*u*r-h*l*r+h*i*c-t*u*c-a*i*m+t*l*m)*A,e[8]=x*A,e[9]=(_*d*r-h*v*r-_*n*m+t*v*m+h*n*f-t*d*f)*A,e[10]=(a*v*r-_*o*r+_*n*c-t*v*c-a*n*f+t*o*f)*A,e[11]=(h*o*r-a*d*r-h*n*c+t*d*c+a*n*m-t*o*m)*A,e[12]=T*A,e[13]=(h*v*i-_*d*i+_*n*u-t*v*u-h*n*p+t*d*p)*A,e[14]=(_*o*i-a*v*i-_*n*l+t*v*l+a*n*p-t*o*p)*A,e[15]=(a*d*i-h*o*i+h*n*l-t*d*l-a*n*u+t*o*u)*A,this}scale(e){const t=this.elements,n=e.x,i=e.y,r=e.z;return t[0]*=n,t[4]*=i,t[8]*=r,t[1]*=n,t[5]*=i,t[9]*=r,t[2]*=n,t[6]*=i,t[10]*=r,t[3]*=n,t[7]*=i,t[11]*=r,this}getMaxScaleOnAxis(){const e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],n=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],i=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,n,i))}makeTranslation(e,t,n){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,n,0,0,0,1),this}makeRotationX(e){const t=Math.cos(e),n=Math.sin(e);return this.set(1,0,0,0,0,t,-n,0,0,n,t,0,0,0,0,1),this}makeRotationY(e){const t=Math.cos(e),n=Math.sin(e);return this.set(t,0,n,0,0,1,0,0,-n,0,t,0,0,0,0,1),this}makeRotationZ(e){const t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,0,n,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){const n=Math.cos(t),i=Math.sin(t),r=1-n,a=e.x,o=e.y,l=e.z,c=r*a,h=r*o;return this.set(c*a+n,c*o-i*l,c*l+i*o,0,c*o+i*l,h*o+n,h*l-i*a,0,c*l-i*o,h*l+i*a,r*l*l+n,0,0,0,0,1),this}makeScale(e,t,n){return this.set(e,0,0,0,0,t,0,0,0,0,n,0,0,0,0,1),this}makeShear(e,t,n,i,r,a){return this.set(1,n,r,0,e,1,a,0,t,i,1,0,0,0,0,1),this}compose(e,t,n){const i=this.elements,r=t._x,a=t._y,o=t._z,l=t._w,c=r+r,h=a+a,d=o+o,u=r*c,m=r*h,_=r*d,v=a*h,p=a*d,f=o*d,g=l*c,y=l*h,x=l*d,T=n.x,w=n.y,A=n.z;return i[0]=(1-(v+f))*T,i[1]=(m+x)*T,i[2]=(_-y)*T,i[3]=0,i[4]=(m-x)*w,i[5]=(1-(u+f))*w,i[6]=(p+g)*w,i[7]=0,i[8]=(_+y)*A,i[9]=(p-g)*A,i[10]=(1-(u+v))*A,i[11]=0,i[12]=e.x,i[13]=e.y,i[14]=e.z,i[15]=1,this}decompose(e,t,n){const i=this.elements;let r=ci.set(i[0],i[1],i[2]).length();const a=ci.set(i[4],i[5],i[6]).length(),o=ci.set(i[8],i[9],i[10]).length();this.determinant()<0&&(r=-r),e.x=i[12],e.y=i[13],e.z=i[14],Yt.copy(this);const c=1/r,h=1/a,d=1/o;return Yt.elements[0]*=c,Yt.elements[1]*=c,Yt.elements[2]*=c,Yt.elements[4]*=h,Yt.elements[5]*=h,Yt.elements[6]*=h,Yt.elements[8]*=d,Yt.elements[9]*=d,Yt.elements[10]*=d,t.setFromRotationMatrix(Yt),n.x=r,n.y=a,n.z=o,this}makePerspective(e,t,n,i,r,a,o=mn){const l=this.elements,c=2*r/(t-e),h=2*r/(n-i),d=(t+e)/(t-e),u=(n+i)/(n-i);let m,_;if(o===mn)m=-(a+r)/(a-r),_=-2*a*r/(a-r);else if(o===Zs)m=-a/(a-r),_=-a*r/(a-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+o);return l[0]=c,l[4]=0,l[8]=d,l[12]=0,l[1]=0,l[5]=h,l[9]=u,l[13]=0,l[2]=0,l[6]=0,l[10]=m,l[14]=_,l[3]=0,l[7]=0,l[11]=-1,l[15]=0,this}makeOrthographic(e,t,n,i,r,a,o=mn){const l=this.elements,c=1/(t-e),h=1/(n-i),d=1/(a-r),u=(t+e)*c,m=(n+i)*h;let _,v;if(o===mn)_=(a+r)*d,v=-2*d;else if(o===Zs)_=r*d,v=-1*d;else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+o);return l[0]=2*c,l[4]=0,l[8]=0,l[12]=-u,l[1]=0,l[5]=2*h,l[9]=0,l[13]=-m,l[2]=0,l[6]=0,l[10]=v,l[14]=-_,l[3]=0,l[7]=0,l[11]=0,l[15]=1,this}equals(e){const t=this.elements,n=e.elements;for(let i=0;i<16;i++)if(t[i]!==n[i])return!1;return!0}fromArray(e,t=0){for(let n=0;n<16;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){const n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e[t+9]=n[9],e[t+10]=n[10],e[t+11]=n[11],e[t+12]=n[12],e[t+13]=n[13],e[t+14]=n[14],e[t+15]=n[15],e}}const ci=new I,Yt=new at,dd=new I(0,0,0),ud=new I(1,1,1),bn=new I,ps=new I,Nt=new I,No=new at,ko=new ts;class en{constructor(e=0,t=0,n=0,i=en.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=t,this._z=n,this._order=i}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,n,i=this._order){return this._x=e,this._y=t,this._z=n,this._order=i,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,n=!0){const i=e.elements,r=i[0],a=i[4],o=i[8],l=i[1],c=i[5],h=i[9],d=i[2],u=i[6],m=i[10];switch(t){case"XYZ":this._y=Math.asin(We(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-h,m),this._z=Math.atan2(-a,r)):(this._x=Math.atan2(u,c),this._z=0);break;case"YXZ":this._x=Math.asin(-We(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(o,m),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-d,r),this._z=0);break;case"ZXY":this._x=Math.asin(We(u,-1,1)),Math.abs(u)<.9999999?(this._y=Math.atan2(-d,m),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-We(d,-1,1)),Math.abs(d)<.9999999?(this._x=Math.atan2(u,m),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-a,c));break;case"YZX":this._z=Math.asin(We(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-d,r)):(this._x=0,this._y=Math.atan2(o,m));break;case"XZY":this._z=Math.asin(-We(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(u,c),this._y=Math.atan2(o,r)):(this._x=Math.atan2(-h,m),this._y=0);break;default:console.warn("THREE.Euler: .setFromRotationMatrix() encountered an unknown order: "+t)}return this._order=t,n===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,n){return No.makeRotationFromQuaternion(e),this.setFromRotationMatrix(No,t,n)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return ko.setFromEuler(this),this.setFromQuaternion(ko,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}}en.DEFAULT_ORDER="XYZ";class vc{constructor(){this.mask=1}set(e){this.mask=(1<<e|0)>>>0}enable(e){this.mask|=1<<e|0}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e|0}disable(e){this.mask&=~(1<<e|0)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return(this.mask&(1<<e|0))!==0}}let fd=0;const Oo=new I,hi=new ts,cn=new at,ms=new I,zi=new I,pd=new I,md=new ts,Bo=new I(1,0,0),zo=new I(0,1,0),Ho=new I(0,0,1),Vo={type:"added"},gd={type:"removed"},di={type:"childadded",child:null},Sr={type:"childremoved",child:null};class mt extends Fi{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:fd++}),this.uuid=Pn(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=mt.DEFAULT_UP.clone();const e=new I,t=new en,n=new ts,i=new I(1,1,1);function r(){n.setFromEuler(t,!1)}function a(){t.setFromQuaternion(n,void 0,!1)}t._onChange(r),n._onChange(a),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:t},quaternion:{configurable:!0,enumerable:!0,value:n},scale:{configurable:!0,enumerable:!0,value:i},modelViewMatrix:{value:new at},normalMatrix:{value:new Ne}}),this.matrix=new at,this.matrixWorld=new at,this.matrixAutoUpdate=mt.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=mt.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new vc,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.userData={}}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return hi.setFromAxisAngle(e,t),this.quaternion.multiply(hi),this}rotateOnWorldAxis(e,t){return hi.setFromAxisAngle(e,t),this.quaternion.premultiply(hi),this}rotateX(e){return this.rotateOnAxis(Bo,e)}rotateY(e){return this.rotateOnAxis(zo,e)}rotateZ(e){return this.rotateOnAxis(Ho,e)}translateOnAxis(e,t){return Oo.copy(e).applyQuaternion(this.quaternion),this.position.add(Oo.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(Bo,e)}translateY(e){return this.translateOnAxis(zo,e)}translateZ(e){return this.translateOnAxis(Ho,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(cn.copy(this.matrixWorld).invert())}lookAt(e,t,n){e.isVector3?ms.copy(e):ms.set(e,t,n);const i=this.parent;this.updateWorldMatrix(!0,!1),zi.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?cn.lookAt(zi,ms,this.up):cn.lookAt(ms,zi,this.up),this.quaternion.setFromRotationMatrix(cn),i&&(cn.extractRotation(i.matrixWorld),hi.setFromRotationMatrix(cn),this.quaternion.premultiply(hi.invert()))}add(e){if(arguments.length>1){for(let t=0;t<arguments.length;t++)this.add(arguments[t]);return this}return e===this?(console.error("THREE.Object3D.add: object can't be added as a child of itself.",e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(Vo),di.child=e,this.dispatchEvent(di),di.child=null):console.error("THREE.Object3D.add: object not an instance of THREE.Object3D.",e),this)}remove(e){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.remove(arguments[n]);return this}const t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(gd),Sr.child=e,this.dispatchEvent(Sr),Sr.child=null),this}removeFromParent(){const e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),cn.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),cn.multiply(e.parent.matrixWorld)),e.applyMatrix4(cn),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(Vo),di.child=e,this.dispatchEvent(di),di.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let n=0,i=this.children.length;n<i;n++){const a=this.children[n].getObjectByProperty(e,t);if(a!==void 0)return a}}getObjectsByProperty(e,t,n=[]){this[e]===t&&n.push(this);const i=this.children;for(let r=0,a=i.length;r<a;r++)i[r].getObjectsByProperty(e,t,n);return n}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(zi,e,pd),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(zi,md,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);const t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}traverse(e){e(this);const t=this.children;for(let n=0,i=t.length;n<i;n++)t[n].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);const t=this.children;for(let n=0,i=t.length;n<i;n++)t[n].traverseVisible(e)}traverseAncestors(e){const t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale),this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);const t=this.children;for(let n=0,i=t.length;n<i;n++)t[n].updateMatrixWorld(e)}updateWorldMatrix(e,t){const n=this.parent;if(e===!0&&n!==null&&n.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),t===!0){const i=this.children;for(let r=0,a=i.length;r<a;r++)i[r].updateWorldMatrix(!1,!0)}}toJSON(e){const t=e===void 0||typeof e=="string",n={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.6,type:"Object",generator:"Object3D.toJSON"});const i={};i.uuid=this.uuid,i.type=this.type,this.name!==""&&(i.name=this.name),this.castShadow===!0&&(i.castShadow=!0),this.receiveShadow===!0&&(i.receiveShadow=!0),this.visible===!1&&(i.visible=!1),this.frustumCulled===!1&&(i.frustumCulled=!1),this.renderOrder!==0&&(i.renderOrder=this.renderOrder),Object.keys(this.userData).length>0&&(i.userData=this.userData),i.layers=this.layers.mask,i.matrix=this.matrix.toArray(),i.up=this.up.toArray(),this.matrixAutoUpdate===!1&&(i.matrixAutoUpdate=!1),this.isInstancedMesh&&(i.type="InstancedMesh",i.count=this.count,i.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(i.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(i.type="BatchedMesh",i.perObjectFrustumCulled=this.perObjectFrustumCulled,i.sortObjects=this.sortObjects,i.drawRanges=this._drawRanges,i.reservedRanges=this._reservedRanges,i.visibility=this._visibility,i.active=this._active,i.bounds=this._bounds.map(o=>({boxInitialized:o.boxInitialized,boxMin:o.box.min.toArray(),boxMax:o.box.max.toArray(),sphereInitialized:o.sphereInitialized,sphereRadius:o.sphere.radius,sphereCenter:o.sphere.center.toArray()})),i.maxInstanceCount=this._maxInstanceCount,i.maxVertexCount=this._maxVertexCount,i.maxIndexCount=this._maxIndexCount,i.geometryInitialized=this._geometryInitialized,i.geometryCount=this._geometryCount,i.matricesTexture=this._matricesTexture.toJSON(e),this._colorsTexture!==null&&(i.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(i.boundingSphere={center:i.boundingSphere.center.toArray(),radius:i.boundingSphere.radius}),this.boundingBox!==null&&(i.boundingBox={min:i.boundingBox.min.toArray(),max:i.boundingBox.max.toArray()}));function r(o,l){return o[l.uuid]===void 0&&(o[l.uuid]=l.toJSON(e)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?i.background=this.background.toJSON():this.background.isTexture&&(i.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(i.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){i.geometry=r(e.geometries,this.geometry);const o=this.geometry.parameters;if(o!==void 0&&o.shapes!==void 0){const l=o.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){const d=l[c];r(e.shapes,d)}else r(e.shapes,l)}}if(this.isSkinnedMesh&&(i.bindMode=this.bindMode,i.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(e.skeletons,this.skeleton),i.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){const o=[];for(let l=0,c=this.material.length;l<c;l++)o.push(r(e.materials,this.material[l]));i.material=o}else i.material=r(e.materials,this.material);if(this.children.length>0){i.children=[];for(let o=0;o<this.children.length;o++)i.children.push(this.children[o].toJSON(e).object)}if(this.animations.length>0){i.animations=[];for(let o=0;o<this.animations.length;o++){const l=this.animations[o];i.animations.push(r(e.animations,l))}}if(t){const o=a(e.geometries),l=a(e.materials),c=a(e.textures),h=a(e.images),d=a(e.shapes),u=a(e.skeletons),m=a(e.animations),_=a(e.nodes);o.length>0&&(n.geometries=o),l.length>0&&(n.materials=l),c.length>0&&(n.textures=c),h.length>0&&(n.images=h),d.length>0&&(n.shapes=d),u.length>0&&(n.skeletons=u),m.length>0&&(n.animations=m),_.length>0&&(n.nodes=_)}return n.object=i,n;function a(o){const l=[];for(const c in o){const h=o[c];delete h.metadata,l.push(h)}return l}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let n=0;n<e.children.length;n++){const i=e.children[n];this.add(i.clone())}return this}}mt.DEFAULT_UP=new I(0,1,0);mt.DEFAULT_MATRIX_AUTO_UPDATE=!0;mt.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;const jt=new I,hn=new I,br=new I,dn=new I,ui=new I,fi=new I,Go=new I,Er=new I,wr=new I,Tr=new I,Ar=new dt,Rr=new dt,Cr=new dt;class Gt{constructor(e=new I,t=new I,n=new I){this.a=e,this.b=t,this.c=n}static getNormal(e,t,n,i){i.subVectors(n,t),jt.subVectors(e,t),i.cross(jt);const r=i.lengthSq();return r>0?i.multiplyScalar(1/Math.sqrt(r)):i.set(0,0,0)}static getBarycoord(e,t,n,i,r){jt.subVectors(i,t),hn.subVectors(n,t),br.subVectors(e,t);const a=jt.dot(jt),o=jt.dot(hn),l=jt.dot(br),c=hn.dot(hn),h=hn.dot(br),d=a*c-o*o;if(d===0)return r.set(0,0,0),null;const u=1/d,m=(c*l-o*h)*u,_=(a*h-o*l)*u;return r.set(1-m-_,_,m)}static containsPoint(e,t,n,i){return this.getBarycoord(e,t,n,i,dn)===null?!1:dn.x>=0&&dn.y>=0&&dn.x+dn.y<=1}static getInterpolation(e,t,n,i,r,a,o,l){return this.getBarycoord(e,t,n,i,dn)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(r,dn.x),l.addScaledVector(a,dn.y),l.addScaledVector(o,dn.z),l)}static getInterpolatedAttribute(e,t,n,i,r,a){return Ar.setScalar(0),Rr.setScalar(0),Cr.setScalar(0),Ar.fromBufferAttribute(e,t),Rr.fromBufferAttribute(e,n),Cr.fromBufferAttribute(e,i),a.setScalar(0),a.addScaledVector(Ar,r.x),a.addScaledVector(Rr,r.y),a.addScaledVector(Cr,r.z),a}static isFrontFacing(e,t,n,i){return jt.subVectors(n,t),hn.subVectors(e,t),jt.cross(hn).dot(i)<0}set(e,t,n){return this.a.copy(e),this.b.copy(t),this.c.copy(n),this}setFromPointsAndIndices(e,t,n,i){return this.a.copy(e[t]),this.b.copy(e[n]),this.c.copy(e[i]),this}setFromAttributeAndIndices(e,t,n,i){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,n),this.c.fromBufferAttribute(e,i),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return jt.subVectors(this.c,this.b),hn.subVectors(this.a,this.b),jt.cross(hn).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(e){return Gt.getNormal(this.a,this.b,this.c,e)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(e,t){return Gt.getBarycoord(e,this.a,this.b,this.c,t)}getInterpolation(e,t,n,i,r){return Gt.getInterpolation(e,this.a,this.b,this.c,t,n,i,r)}containsPoint(e){return Gt.containsPoint(e,this.a,this.b,this.c)}isFrontFacing(e){return Gt.isFrontFacing(this.a,this.b,this.c,e)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){const n=this.a,i=this.b,r=this.c;let a,o;ui.subVectors(i,n),fi.subVectors(r,n),Er.subVectors(e,n);const l=ui.dot(Er),c=fi.dot(Er);if(l<=0&&c<=0)return t.copy(n);wr.subVectors(e,i);const h=ui.dot(wr),d=fi.dot(wr);if(h>=0&&d<=h)return t.copy(i);const u=l*d-h*c;if(u<=0&&l>=0&&h<=0)return a=l/(l-h),t.copy(n).addScaledVector(ui,a);Tr.subVectors(e,r);const m=ui.dot(Tr),_=fi.dot(Tr);if(_>=0&&m<=_)return t.copy(r);const v=m*c-l*_;if(v<=0&&c>=0&&_<=0)return o=c/(c-_),t.copy(n).addScaledVector(fi,o);const p=h*_-m*d;if(p<=0&&d-h>=0&&m-_>=0)return Go.subVectors(r,i),o=(d-h)/(d-h+(m-_)),t.copy(i).addScaledVector(Go,o);const f=1/(p+v+u);return a=v*f,o=u*f,t.copy(n).addScaledVector(ui,a).addScaledVector(fi,o)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}}const yc={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},En={h:0,s:0,l:0},gs={h:0,s:0,l:0};function Pr(s,e,t){return t<0&&(t+=1),t>1&&(t-=1),t<1/6?s+(e-s)*6*t:t<1/2?e:t<2/3?s+(e-s)*6*(2/3-t):s}class ke{constructor(e,t,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,n)}set(e,t,n){if(t===void 0&&n===void 0){const i=e;i&&i.isColor?this.copy(i):typeof i=="number"?this.setHex(i):typeof i=="string"&&this.setStyle(i)}else this.setRGB(e,t,n);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=xt){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,Ye.toWorkingColorSpace(this,t),this}setRGB(e,t,n,i=Ye.workingColorSpace){return this.r=e,this.g=t,this.b=n,Ye.toWorkingColorSpace(this,i),this}setHSL(e,t,n,i=Ye.workingColorSpace){if(e=Qh(e,1),t=We(t,0,1),n=We(n,0,1),t===0)this.r=this.g=this.b=n;else{const r=n<=.5?n*(1+t):n+t-n*t,a=2*n-r;this.r=Pr(a,r,e+1/3),this.g=Pr(a,r,e),this.b=Pr(a,r,e-1/3)}return Ye.toWorkingColorSpace(this,i),this}setStyle(e,t=xt){function n(r){r!==void 0&&parseFloat(r)<1&&console.warn("THREE.Color: Alpha component of "+e+" will be ignored.")}let i;if(i=/^(\w+)\(([^\)]*)\)/.exec(e)){let r;const a=i[1],o=i[2];switch(a){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return n(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,t);if(r=/^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return n(r[4]),this.setRGB(Math.min(100,parseInt(r[1],10))/100,Math.min(100,parseInt(r[2],10))/100,Math.min(100,parseInt(r[3],10))/100,t);break;case"hsl":case"hsla":if(r=/^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return n(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,t);break;default:console.warn("THREE.Color: Unknown color model "+e)}}else if(i=/^\#([A-Fa-f\d]+)$/.exec(e)){const r=i[1],a=r.length;if(a===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,t);if(a===6)return this.setHex(parseInt(r,16),t);console.warn("THREE.Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=xt){const n=yc[e.toLowerCase()];return n!==void 0?this.setHex(n,t):console.warn("THREE.Color: Unknown color "+e),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=gn(e.r),this.g=gn(e.g),this.b=gn(e.b),this}copyLinearToSRGB(e){return this.r=Ti(e.r),this.g=Ti(e.g),this.b=Ti(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=xt){return Ye.fromWorkingColorSpace(Tt.copy(this),e),Math.round(We(Tt.r*255,0,255))*65536+Math.round(We(Tt.g*255,0,255))*256+Math.round(We(Tt.b*255,0,255))}getHexString(e=xt){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=Ye.workingColorSpace){Ye.fromWorkingColorSpace(Tt.copy(this),t);const n=Tt.r,i=Tt.g,r=Tt.b,a=Math.max(n,i,r),o=Math.min(n,i,r);let l,c;const h=(o+a)/2;if(o===a)l=0,c=0;else{const d=a-o;switch(c=h<=.5?d/(a+o):d/(2-a-o),a){case n:l=(i-r)/d+(i<r?6:0);break;case i:l=(r-n)/d+2;break;case r:l=(n-i)/d+4;break}l/=6}return e.h=l,e.s=c,e.l=h,e}getRGB(e,t=Ye.workingColorSpace){return Ye.fromWorkingColorSpace(Tt.copy(this),t),e.r=Tt.r,e.g=Tt.g,e.b=Tt.b,e}getStyle(e=xt){Ye.fromWorkingColorSpace(Tt.copy(this),e);const t=Tt.r,n=Tt.g,i=Tt.b;return e!==xt?`color(${e} ${t.toFixed(3)} ${n.toFixed(3)} ${i.toFixed(3)})`:`rgb(${Math.round(t*255)},${Math.round(n*255)},${Math.round(i*255)})`}offsetHSL(e,t,n){return this.getHSL(En),this.setHSL(En.h+e,En.s+t,En.l+n)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,n){return this.r=e.r+(t.r-e.r)*n,this.g=e.g+(t.g-e.g)*n,this.b=e.b+(t.b-e.b)*n,this}lerpHSL(e,t){this.getHSL(En),e.getHSL(gs);const n=fr(En.h,gs.h,t),i=fr(En.s,gs.s,t),r=fr(En.l,gs.l,t);return this.setHSL(n,i,r),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){const t=this.r,n=this.g,i=this.b,r=e.elements;return this.r=r[0]*t+r[3]*n+r[6]*i,this.g=r[1]*t+r[4]*n+r[7]*i,this.b=r[2]*t+r[5]*n+r[8]*i,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}}const Tt=new ke;ke.NAMES=yc;let _d=0;class tn extends Fi{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:_d++}),this.uuid=Pn(),this.name="",this.type="Material",this.blending=Ei,this.side=Dn,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=Yr,this.blendDst=jr,this.blendEquation=Yn,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new ke(0,0,0),this.blendAlpha=0,this.depthFunc=Ai,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=Po,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=si,this.stencilZFail=si,this.stencilZPass=si,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(const t in e){const n=e[t];if(n===void 0){console.warn(`THREE.Material: parameter '${t}' has value of undefined.`);continue}const i=this[t];if(i===void 0){console.warn(`THREE.Material: '${t}' is not a property of THREE.${this.type}.`);continue}i&&i.isColor?i.set(n):i&&i.isVector3&&n&&n.isVector3?i.copy(n):this[t]=n}}toJSON(e){const t=e===void 0||typeof e=="string";t&&(e={textures:{},images:{}});const n={metadata:{version:4.6,type:"Material",generator:"Material.toJSON"}};n.uuid=this.uuid,n.type=this.type,this.name!==""&&(n.name=this.name),this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&this.emissiveIntensity!==1&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessRange!==void 0&&(n.iridescenceThicknessRange=this.iridescenceThicknessRange),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(e).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(e).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(e).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(e).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(e).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&this.attenuationDistance!==1/0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.shadowSide!==null&&(n.shadowSide=this.shadowSide),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),this.blending!==Ei&&(n.blending=this.blending),this.side!==Dn&&(n.side=this.side),this.vertexColors===!0&&(n.vertexColors=!0),this.opacity<1&&(n.opacity=this.opacity),this.transparent===!0&&(n.transparent=!0),this.blendSrc!==Yr&&(n.blendSrc=this.blendSrc),this.blendDst!==jr&&(n.blendDst=this.blendDst),this.blendEquation!==Yn&&(n.blendEquation=this.blendEquation),this.blendSrcAlpha!==null&&(n.blendSrcAlpha=this.blendSrcAlpha),this.blendDstAlpha!==null&&(n.blendDstAlpha=this.blendDstAlpha),this.blendEquationAlpha!==null&&(n.blendEquationAlpha=this.blendEquationAlpha),this.blendColor&&this.blendColor.isColor&&(n.blendColor=this.blendColor.getHex()),this.blendAlpha!==0&&(n.blendAlpha=this.blendAlpha),this.depthFunc!==Ai&&(n.depthFunc=this.depthFunc),this.depthTest===!1&&(n.depthTest=this.depthTest),this.depthWrite===!1&&(n.depthWrite=this.depthWrite),this.colorWrite===!1&&(n.colorWrite=this.colorWrite),this.stencilWriteMask!==255&&(n.stencilWriteMask=this.stencilWriteMask),this.stencilFunc!==Po&&(n.stencilFunc=this.stencilFunc),this.stencilRef!==0&&(n.stencilRef=this.stencilRef),this.stencilFuncMask!==255&&(n.stencilFuncMask=this.stencilFuncMask),this.stencilFail!==si&&(n.stencilFail=this.stencilFail),this.stencilZFail!==si&&(n.stencilZFail=this.stencilZFail),this.stencilZPass!==si&&(n.stencilZPass=this.stencilZPass),this.stencilWrite===!0&&(n.stencilWrite=this.stencilWrite),this.rotation!==void 0&&this.rotation!==0&&(n.rotation=this.rotation),this.polygonOffset===!0&&(n.polygonOffset=!0),this.polygonOffsetFactor!==0&&(n.polygonOffsetFactor=this.polygonOffsetFactor),this.polygonOffsetUnits!==0&&(n.polygonOffsetUnits=this.polygonOffsetUnits),this.linewidth!==void 0&&this.linewidth!==1&&(n.linewidth=this.linewidth),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.dithering===!0&&(n.dithering=!0),this.alphaTest>0&&(n.alphaTest=this.alphaTest),this.alphaHash===!0&&(n.alphaHash=!0),this.alphaToCoverage===!0&&(n.alphaToCoverage=!0),this.premultipliedAlpha===!0&&(n.premultipliedAlpha=!0),this.forceSinglePass===!0&&(n.forceSinglePass=!0),this.wireframe===!0&&(n.wireframe=!0),this.wireframeLinewidth>1&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!=="round"&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!=="round"&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading===!0&&(n.flatShading=!0),this.visible===!1&&(n.visible=!1),this.toneMapped===!1&&(n.toneMapped=!1),this.fog===!1&&(n.fog=!1),Object.keys(this.userData).length>0&&(n.userData=this.userData);function i(r){const a=[];for(const o in r){const l=r[o];delete l.metadata,a.push(l)}return a}if(t){const r=i(e.textures),a=i(e.images);r.length>0&&(n.textures=r),a.length>0&&(n.images=a)}return n}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;const t=e.clippingPlanes;let n=null;if(t!==null){const i=t.length;n=new Array(i);for(let r=0;r!==i;++r)n[r]=t[r].clone()}return this.clippingPlanes=n,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(e){e===!0&&this.version++}onBuild(){console.warn("Material: onBuild() has been removed.")}}class Wt extends tn{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new ke(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new en,this.combine=qa,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}}const ft=new I,_s=new De;class Qt{constructor(e,t,n=!1){if(Array.isArray(e))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,this.name="",this.array=e,this.itemSize=t,this.count=e!==void 0?e.length/t:0,this.normalized=n,this.usage=Da,this.updateRanges=[],this.gpuType=pn,this.version=0}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this}copyAt(e,t,n){e*=this.itemSize,n*=t.itemSize;for(let i=0,r=this.itemSize;i<r;i++)this.array[e+i]=t.array[n+i];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,n=this.count;t<n;t++)_s.fromBufferAttribute(this,t),_s.applyMatrix3(e),this.setXY(t,_s.x,_s.y);else if(this.itemSize===3)for(let t=0,n=this.count;t<n;t++)ft.fromBufferAttribute(this,t),ft.applyMatrix3(e),this.setXYZ(t,ft.x,ft.y,ft.z);return this}applyMatrix4(e){for(let t=0,n=this.count;t<n;t++)ft.fromBufferAttribute(this,t),ft.applyMatrix4(e),this.setXYZ(t,ft.x,ft.y,ft.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)ft.fromBufferAttribute(this,t),ft.applyNormalMatrix(e),this.setXYZ(t,ft.x,ft.y,ft.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)ft.fromBufferAttribute(this,t),ft.transformDirection(e),this.setXYZ(t,ft.x,ft.y,ft.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let n=this.array[e*this.itemSize+t];return this.normalized&&(n=sn(n,this.array)),n}setComponent(e,t,n){return this.normalized&&(n=tt(n,this.array)),this.array[e*this.itemSize+t]=n,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=sn(t,this.array)),t}setX(e,t){return this.normalized&&(t=tt(t,this.array)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=sn(t,this.array)),t}setY(e,t){return this.normalized&&(t=tt(t,this.array)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=sn(t,this.array)),t}setZ(e,t){return this.normalized&&(t=tt(t,this.array)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=sn(t,this.array)),t}setW(e,t){return this.normalized&&(t=tt(t,this.array)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,n){return e*=this.itemSize,this.normalized&&(t=tt(t,this.array),n=tt(n,this.array)),this.array[e+0]=t,this.array[e+1]=n,this}setXYZ(e,t,n,i){return e*=this.itemSize,this.normalized&&(t=tt(t,this.array),n=tt(n,this.array),i=tt(i,this.array)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=i,this}setXYZW(e,t,n,i,r){return e*=this.itemSize,this.normalized&&(t=tt(t,this.array),n=tt(n,this.array),i=tt(i,this.array),r=tt(r,this.array)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=i,this.array[e+3]=r,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){const e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return this.name!==""&&(e.name=this.name),this.usage!==Da&&(e.usage=this.usage),e}}class xc extends Qt{constructor(e,t,n){super(new Uint16Array(e),t,n)}}class Mc extends Qt{constructor(e,t,n){super(new Uint32Array(e),t,n)}}class Je extends Qt{constructor(e,t,n){super(new Float32Array(e),t,n)}}let vd=0;const zt=new at,Lr=new mt,pi=new I,kt=new ns,Hi=new ns,yt=new I;class bt extends Fi{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:vd++}),this.uuid=Pn(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={}}getIndex(){return this.index}setIndex(e){return Array.isArray(e)?this.index=new(mc(e)?Mc:xc)(e,1):this.index=e,this}setIndirect(e){return this.indirect=e,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,n=0){this.groups.push({start:e,count:t,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){const t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);const n=this.attributes.normal;if(n!==void 0){const r=new Ne().getNormalMatrix(e);n.applyNormalMatrix(r),n.needsUpdate=!0}const i=this.attributes.tangent;return i!==void 0&&(i.transformDirection(e),i.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}applyQuaternion(e){return zt.makeRotationFromQuaternion(e),this.applyMatrix4(zt),this}rotateX(e){return zt.makeRotationX(e),this.applyMatrix4(zt),this}rotateY(e){return zt.makeRotationY(e),this.applyMatrix4(zt),this}rotateZ(e){return zt.makeRotationZ(e),this.applyMatrix4(zt),this}translate(e,t,n){return zt.makeTranslation(e,t,n),this.applyMatrix4(zt),this}scale(e,t,n){return zt.makeScale(e,t,n),this.applyMatrix4(zt),this}lookAt(e){return Lr.lookAt(e),Lr.updateMatrix(),this.applyMatrix4(Lr.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(pi).negate(),this.translate(pi.x,pi.y,pi.z),this}setFromPoints(e){const t=this.getAttribute("position");if(t===void 0){const n=[];for(let i=0,r=e.length;i<r;i++){const a=e[i];n.push(a.x,a.y,a.z||0)}this.setAttribute("position",new Je(n,3))}else{const n=Math.min(e.length,t.count);for(let i=0;i<n;i++){const r=e[i];t.setXYZ(i,r.x,r.y,r.z||0)}e.length>t.count&&console.warn("THREE.BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new ns);const e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new I(-1/0,-1/0,-1/0),new I(1/0,1/0,1/0));return}if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let n=0,i=t.length;n<i;n++){const r=t[n];kt.setFromBufferAttribute(r),this.morphTargetsRelative?(yt.addVectors(this.boundingBox.min,kt.min),this.boundingBox.expandByPoint(yt),yt.addVectors(this.boundingBox.max,kt.max),this.boundingBox.expandByPoint(yt)):(this.boundingBox.expandByPoint(kt.min),this.boundingBox.expandByPoint(kt.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&console.error('THREE.BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new is);const e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new I,1/0);return}if(e){const n=this.boundingSphere.center;if(kt.setFromBufferAttribute(e),t)for(let r=0,a=t.length;r<a;r++){const o=t[r];Hi.setFromBufferAttribute(o),this.morphTargetsRelative?(yt.addVectors(kt.min,Hi.min),kt.expandByPoint(yt),yt.addVectors(kt.max,Hi.max),kt.expandByPoint(yt)):(kt.expandByPoint(Hi.min),kt.expandByPoint(Hi.max))}kt.getCenter(n);let i=0;for(let r=0,a=e.count;r<a;r++)yt.fromBufferAttribute(e,r),i=Math.max(i,n.distanceToSquared(yt));if(t)for(let r=0,a=t.length;r<a;r++){const o=t[r],l=this.morphTargetsRelative;for(let c=0,h=o.count;c<h;c++)yt.fromBufferAttribute(o,c),l&&(pi.fromBufferAttribute(e,c),yt.add(pi)),i=Math.max(i,n.distanceToSquared(yt))}this.boundingSphere.radius=Math.sqrt(i),isNaN(this.boundingSphere.radius)&&console.error('THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){const e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){console.error("THREE.BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}const n=t.position,i=t.normal,r=t.uv;this.hasAttribute("tangent")===!1&&this.setAttribute("tangent",new Qt(new Float32Array(4*n.count),4));const a=this.getAttribute("tangent"),o=[],l=[];for(let C=0;C<n.count;C++)o[C]=new I,l[C]=new I;const c=new I,h=new I,d=new I,u=new De,m=new De,_=new De,v=new I,p=new I;function f(C,E,M){c.fromBufferAttribute(n,C),h.fromBufferAttribute(n,E),d.fromBufferAttribute(n,M),u.fromBufferAttribute(r,C),m.fromBufferAttribute(r,E),_.fromBufferAttribute(r,M),h.sub(c),d.sub(c),m.sub(u),_.sub(u);const P=1/(m.x*_.y-_.x*m.y);isFinite(P)&&(v.copy(h).multiplyScalar(_.y).addScaledVector(d,-m.y).multiplyScalar(P),p.copy(d).multiplyScalar(m.x).addScaledVector(h,-_.x).multiplyScalar(P),o[C].add(v),o[E].add(v),o[M].add(v),l[C].add(p),l[E].add(p),l[M].add(p))}let g=this.groups;g.length===0&&(g=[{start:0,count:e.count}]);for(let C=0,E=g.length;C<E;++C){const M=g[C],P=M.start,B=M.count;for(let z=P,X=P+B;z<X;z+=3)f(e.getX(z+0),e.getX(z+1),e.getX(z+2))}const y=new I,x=new I,T=new I,w=new I;function A(C){T.fromBufferAttribute(i,C),w.copy(T);const E=o[C];y.copy(E),y.sub(T.multiplyScalar(T.dot(E))).normalize(),x.crossVectors(w,E);const P=x.dot(l[C])<0?-1:1;a.setXYZW(C,y.x,y.y,y.z,P)}for(let C=0,E=g.length;C<E;++C){const M=g[C],P=M.start,B=M.count;for(let z=P,X=P+B;z<X;z+=3)A(e.getX(z+0)),A(e.getX(z+1)),A(e.getX(z+2))}}computeVertexNormals(){const e=this.index,t=this.getAttribute("position");if(t!==void 0){let n=this.getAttribute("normal");if(n===void 0)n=new Qt(new Float32Array(t.count*3),3),this.setAttribute("normal",n);else for(let u=0,m=n.count;u<m;u++)n.setXYZ(u,0,0,0);const i=new I,r=new I,a=new I,o=new I,l=new I,c=new I,h=new I,d=new I;if(e)for(let u=0,m=e.count;u<m;u+=3){const _=e.getX(u+0),v=e.getX(u+1),p=e.getX(u+2);i.fromBufferAttribute(t,_),r.fromBufferAttribute(t,v),a.fromBufferAttribute(t,p),h.subVectors(a,r),d.subVectors(i,r),h.cross(d),o.fromBufferAttribute(n,_),l.fromBufferAttribute(n,v),c.fromBufferAttribute(n,p),o.add(h),l.add(h),c.add(h),n.setXYZ(_,o.x,o.y,o.z),n.setXYZ(v,l.x,l.y,l.z),n.setXYZ(p,c.x,c.y,c.z)}else for(let u=0,m=t.count;u<m;u+=3)i.fromBufferAttribute(t,u+0),r.fromBufferAttribute(t,u+1),a.fromBufferAttribute(t,u+2),h.subVectors(a,r),d.subVectors(i,r),h.cross(d),n.setXYZ(u+0,h.x,h.y,h.z),n.setXYZ(u+1,h.x,h.y,h.z),n.setXYZ(u+2,h.x,h.y,h.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){const e=this.attributes.normal;for(let t=0,n=e.count;t<n;t++)yt.fromBufferAttribute(e,t),yt.normalize(),e.setXYZ(t,yt.x,yt.y,yt.z)}toNonIndexed(){function e(o,l){const c=o.array,h=o.itemSize,d=o.normalized,u=new c.constructor(l.length*h);let m=0,_=0;for(let v=0,p=l.length;v<p;v++){o.isInterleavedBufferAttribute?m=l[v]*o.data.stride+o.offset:m=l[v]*h;for(let f=0;f<h;f++)u[_++]=c[m++]}return new Qt(u,h,d)}if(this.index===null)return console.warn("THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;const t=new bt,n=this.index.array,i=this.attributes;for(const o in i){const l=i[o],c=e(l,n);t.setAttribute(o,c)}const r=this.morphAttributes;for(const o in r){const l=[],c=r[o];for(let h=0,d=c.length;h<d;h++){const u=c[h],m=e(u,n);l.push(m)}t.morphAttributes[o]=l}t.morphTargetsRelative=this.morphTargetsRelative;const a=this.groups;for(let o=0,l=a.length;o<l;o++){const c=a[o];t.addGroup(c.start,c.count,c.materialIndex)}return t}toJSON(){const e={metadata:{version:4.6,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(e.uuid=this.uuid,e.type=this.type,this.name!==""&&(e.name=this.name),Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0){const l=this.parameters;for(const c in l)l[c]!==void 0&&(e[c]=l[c]);return e}e.data={attributes:{}};const t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});const n=this.attributes;for(const l in n){const c=n[l];e.data.attributes[l]=c.toJSON(e.data)}const i={};let r=!1;for(const l in this.morphAttributes){const c=this.morphAttributes[l],h=[];for(let d=0,u=c.length;d<u;d++){const m=c[d];h.push(m.toJSON(e.data))}h.length>0&&(i[l]=h,r=!0)}r&&(e.data.morphAttributes=i,e.data.morphTargetsRelative=this.morphTargetsRelative);const a=this.groups;a.length>0&&(e.data.groups=JSON.parse(JSON.stringify(a)));const o=this.boundingSphere;return o!==null&&(e.data.boundingSphere={center:o.center.toArray(),radius:o.radius}),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;const t={};this.name=e.name;const n=e.index;n!==null&&this.setIndex(n.clone(t));const i=e.attributes;for(const c in i){const h=i[c];this.setAttribute(c,h.clone(t))}const r=e.morphAttributes;for(const c in r){const h=[],d=r[c];for(let u=0,m=d.length;u<m;u++)h.push(d[u].clone(t));this.morphAttributes[c]=h}this.morphTargetsRelative=e.morphTargetsRelative;const a=e.groups;for(let c=0,h=a.length;c<h;c++){const d=a[c];this.addGroup(d.start,d.count,d.materialIndex)}const o=e.boundingBox;o!==null&&(this.boundingBox=o.clone());const l=e.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this}dispose(){this.dispatchEvent({type:"dispose"})}}const Wo=new at,zn=new eo,vs=new is,Xo=new I,ys=new I,xs=new I,Ms=new I,Dr=new I,Ss=new I,qo=new I,bs=new I;class we extends mt{constructor(e=new bt,t=new Wt){super(),this.isMesh=!0,this.type="Mesh",this.geometry=e,this.material=t,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0&&(this.morphTargetInfluences=e.morphTargetInfluences.slice()),e.morphTargetDictionary!==void 0&&(this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary)),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}updateMorphTargets(){const t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){const i=t[n[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=i.length;r<a;r++){const o=i[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}getVertexPosition(e,t){const n=this.geometry,i=n.attributes.position,r=n.morphAttributes.position,a=n.morphTargetsRelative;t.fromBufferAttribute(i,e);const o=this.morphTargetInfluences;if(r&&o){Ss.set(0,0,0);for(let l=0,c=r.length;l<c;l++){const h=o[l],d=r[l];h!==0&&(Dr.fromBufferAttribute(d,e),a?Ss.addScaledVector(Dr,h):Ss.addScaledVector(Dr.sub(t),h))}t.add(Ss)}return t}raycast(e,t){const n=this.geometry,i=this.material,r=this.matrixWorld;i!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),vs.copy(n.boundingSphere),vs.applyMatrix4(r),zn.copy(e.ray).recast(e.near),!(vs.containsPoint(zn.origin)===!1&&(zn.intersectSphere(vs,Xo)===null||zn.origin.distanceToSquared(Xo)>(e.far-e.near)**2))&&(Wo.copy(r).invert(),zn.copy(e.ray).applyMatrix4(Wo),!(n.boundingBox!==null&&zn.intersectsBox(n.boundingBox)===!1)&&this._computeIntersections(e,t,zn)))}_computeIntersections(e,t,n){let i;const r=this.geometry,a=this.material,o=r.index,l=r.attributes.position,c=r.attributes.uv,h=r.attributes.uv1,d=r.attributes.normal,u=r.groups,m=r.drawRange;if(o!==null)if(Array.isArray(a))for(let _=0,v=u.length;_<v;_++){const p=u[_],f=a[p.materialIndex],g=Math.max(p.start,m.start),y=Math.min(o.count,Math.min(p.start+p.count,m.start+m.count));for(let x=g,T=y;x<T;x+=3){const w=o.getX(x),A=o.getX(x+1),C=o.getX(x+2);i=Es(this,f,e,n,c,h,d,w,A,C),i&&(i.faceIndex=Math.floor(x/3),i.face.materialIndex=p.materialIndex,t.push(i))}}else{const _=Math.max(0,m.start),v=Math.min(o.count,m.start+m.count);for(let p=_,f=v;p<f;p+=3){const g=o.getX(p),y=o.getX(p+1),x=o.getX(p+2);i=Es(this,a,e,n,c,h,d,g,y,x),i&&(i.faceIndex=Math.floor(p/3),t.push(i))}}else if(l!==void 0)if(Array.isArray(a))for(let _=0,v=u.length;_<v;_++){const p=u[_],f=a[p.materialIndex],g=Math.max(p.start,m.start),y=Math.min(l.count,Math.min(p.start+p.count,m.start+m.count));for(let x=g,T=y;x<T;x+=3){const w=x,A=x+1,C=x+2;i=Es(this,f,e,n,c,h,d,w,A,C),i&&(i.faceIndex=Math.floor(x/3),i.face.materialIndex=p.materialIndex,t.push(i))}}else{const _=Math.max(0,m.start),v=Math.min(l.count,m.start+m.count);for(let p=_,f=v;p<f;p+=3){const g=p,y=p+1,x=p+2;i=Es(this,a,e,n,c,h,d,g,y,x),i&&(i.faceIndex=Math.floor(p/3),t.push(i))}}}}function yd(s,e,t,n,i,r,a,o){let l;if(e.side===At?l=n.intersectTriangle(a,r,i,!0,o):l=n.intersectTriangle(i,r,a,e.side===Dn,o),l===null)return null;bs.copy(o),bs.applyMatrix4(s.matrixWorld);const c=t.ray.origin.distanceTo(bs);return c<t.near||c>t.far?null:{distance:c,point:bs.clone(),object:s}}function Es(s,e,t,n,i,r,a,o,l,c){s.getVertexPosition(o,ys),s.getVertexPosition(l,xs),s.getVertexPosition(c,Ms);const h=yd(s,e,t,n,ys,xs,Ms,qo);if(h){const d=new I;Gt.getBarycoord(qo,ys,xs,Ms,d),i&&(h.uv=Gt.getInterpolatedAttribute(i,o,l,c,d,new De)),r&&(h.uv1=Gt.getInterpolatedAttribute(r,o,l,c,d,new De)),a&&(h.normal=Gt.getInterpolatedAttribute(a,o,l,c,d,new I),h.normal.dot(n.direction)>0&&h.normal.multiplyScalar(-1));const u={a:o,b:l,c,normal:new I,materialIndex:0};Gt.getNormal(ys,xs,Ms,u.normal),h.face=u,h.barycoord=d}return h}class pt extends bt{constructor(e=1,t=1,n=1,i=1,r=1,a=1){super(),this.type="BoxGeometry",this.parameters={width:e,height:t,depth:n,widthSegments:i,heightSegments:r,depthSegments:a};const o=this;i=Math.floor(i),r=Math.floor(r),a=Math.floor(a);const l=[],c=[],h=[],d=[];let u=0,m=0;_("z","y","x",-1,-1,n,t,e,a,r,0),_("z","y","x",1,-1,n,t,-e,a,r,1),_("x","z","y",1,1,e,n,t,i,a,2),_("x","z","y",1,-1,e,n,-t,i,a,3),_("x","y","z",1,-1,e,t,n,i,r,4),_("x","y","z",-1,-1,e,t,-n,i,r,5),this.setIndex(l),this.setAttribute("position",new Je(c,3)),this.setAttribute("normal",new Je(h,3)),this.setAttribute("uv",new Je(d,2));function _(v,p,f,g,y,x,T,w,A,C,E){const M=x/A,P=T/C,B=x/2,z=T/2,X=w/2,Y=A+1,W=C+1;let Z=0,V=0;const te=new I;for(let ue=0;ue<W;ue++){const be=ue*P-z;for(let Ue=0;Ue<Y;Ue++){const je=Ue*M-B;te[v]=je*g,te[p]=be*y,te[f]=X,c.push(te.x,te.y,te.z),te[v]=0,te[p]=0,te[f]=w>0?1:-1,h.push(te.x,te.y,te.z),d.push(Ue/A),d.push(1-ue/C),Z+=1}}for(let ue=0;ue<C;ue++)for(let be=0;be<A;be++){const Ue=u+be+Y*ue,je=u+be+Y*(ue+1),q=u+(be+1)+Y*(ue+1),ee=u+(be+1)+Y*ue;l.push(Ue,je,ee),l.push(je,q,ee),V+=6}o.addGroup(m,V,E),m+=V,u+=Z}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new pt(e.width,e.height,e.depth,e.widthSegments,e.heightSegments,e.depthSegments)}}function Ii(s){const e={};for(const t in s){e[t]={};for(const n in s[t]){const i=s[t][n];i&&(i.isColor||i.isMatrix3||i.isMatrix4||i.isVector2||i.isVector3||i.isVector4||i.isTexture||i.isQuaternion)?i.isRenderTargetTexture?(console.warn("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[t][n]=null):e[t][n]=i.clone():Array.isArray(i)?e[t][n]=i.slice():e[t][n]=i}}return e}function Pt(s){const e={};for(let t=0;t<s.length;t++){const n=Ii(s[t]);for(const i in n)e[i]=n[i]}return e}function xd(s){const e=[];for(let t=0;t<s.length;t++)e.push(s[t].clone());return e}function Sc(s){const e=s.getRenderTarget();return e===null?s.outputColorSpace:e.isXRRenderTarget===!0?e.texture.colorSpace:Ye.workingColorSpace}const Md={clone:Ii,merge:Pt};var Sd=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,bd=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`;class In extends tn{constructor(e){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=Sd,this.fragmentShader=bd,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=Ii(e.uniforms),this.uniformsGroups=xd(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this}toJSON(e){const t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(const i in this.uniforms){const a=this.uniforms[i].value;a&&a.isTexture?t.uniforms[i]={type:"t",value:a.toJSON(e).uuid}:a&&a.isColor?t.uniforms[i]={type:"c",value:a.getHex()}:a&&a.isVector2?t.uniforms[i]={type:"v2",value:a.toArray()}:a&&a.isVector3?t.uniforms[i]={type:"v3",value:a.toArray()}:a&&a.isVector4?t.uniforms[i]={type:"v4",value:a.toArray()}:a&&a.isMatrix3?t.uniforms[i]={type:"m3",value:a.toArray()}:a&&a.isMatrix4?t.uniforms[i]={type:"m4",value:a.toArray()}:t.uniforms[i]={value:a}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;const n={};for(const i in this.extensions)this.extensions[i]===!0&&(n[i]=!0);return Object.keys(n).length>0&&(t.extensions=n),t}}class bc extends mt{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new at,this.projectionMatrix=new at,this.projectionMatrixInverse=new at,this.coordinateSystem=mn}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorldInverse.copy(this.matrixWorld).invert()}updateWorldMatrix(e,t){super.updateWorldMatrix(e,t),this.matrixWorldInverse.copy(this.matrixWorld).invert()}clone(){return new this.constructor().copy(this)}}const wn=new I,$o=new De,Yo=new De;class Vt extends bc{constructor(e=50,t=1,n=.1,i=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=n,this.far=i,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){const t=.5*this.getFilmHeight()/e;this.fov=Ia*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){const e=Math.tan(ur*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return Ia*2*Math.atan(Math.tan(ur*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,n){wn.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(wn.x,wn.y).multiplyScalar(-e/wn.z),wn.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(wn.x,wn.y).multiplyScalar(-e/wn.z)}getViewSize(e,t){return this.getViewBounds(e,$o,Yo),t.subVectors(Yo,$o)}setViewOffset(e,t,n,i,r,a){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=i,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){const e=this.near;let t=e*Math.tan(ur*.5*this.fov)/this.zoom,n=2*t,i=this.aspect*n,r=-.5*i;const a=this.view;if(this.view!==null&&this.view.enabled){const l=a.fullWidth,c=a.fullHeight;r+=a.offsetX*i/l,t-=a.offsetY*n/c,i*=a.width/l,n*=a.height/c}const o=this.filmOffset;o!==0&&(r+=e*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+i,t,t-n,e,this.far,this.coordinateSystem),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){const t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}}const mi=-90,gi=1;class Ed extends mt{constructor(e,t,n){super(),this.type="CubeCamera",this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;const i=new Vt(mi,gi,e,t);i.layers=this.layers,this.add(i);const r=new Vt(mi,gi,e,t);r.layers=this.layers,this.add(r);const a=new Vt(mi,gi,e,t);a.layers=this.layers,this.add(a);const o=new Vt(mi,gi,e,t);o.layers=this.layers,this.add(o);const l=new Vt(mi,gi,e,t);l.layers=this.layers,this.add(l);const c=new Vt(mi,gi,e,t);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){const e=this.coordinateSystem,t=this.children.concat(),[n,i,r,a,o,l]=t;for(const c of t)this.remove(c);if(e===mn)n.up.set(0,1,0),n.lookAt(1,0,0),i.up.set(0,1,0),i.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(e===Zs)n.up.set(0,-1,0),n.lookAt(-1,0,0),i.up.set(0,-1,0),i.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+e);for(const c of t)this.add(c),c.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();const{renderTarget:n,activeMipmapLevel:i}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());const[r,a,o,l,c,h]=this.children,d=e.getRenderTarget(),u=e.getActiveCubeFace(),m=e.getActiveMipmapLevel(),_=e.xr.enabled;e.xr.enabled=!1;const v=n.texture.generateMipmaps;n.texture.generateMipmaps=!1,e.setRenderTarget(n,0,i),e.render(t,r),e.setRenderTarget(n,1,i),e.render(t,a),e.setRenderTarget(n,2,i),e.render(t,o),e.setRenderTarget(n,3,i),e.render(t,l),e.setRenderTarget(n,4,i),e.render(t,c),n.texture.generateMipmaps=v,e.setRenderTarget(n,5,i),e.render(t,h),e.setRenderTarget(d,u,m),e.xr.enabled=_,n.texture.needsPMREMUpdate=!0}}class Ec extends Dt{constructor(e,t,n,i,r,a,o,l,c,h){e=e!==void 0?e:[],t=t!==void 0?t:Ri,super(e,t,n,i,r,a,o,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}}class wd extends ti{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;const n={width:e,height:e,depth:1},i=[n,n,n,n,n,n];this.texture=new Ec(i,t.mapping,t.wrapS,t.wrapT,t.magFilter,t.minFilter,t.format,t.type,t.anisotropy,t.colorSpace),this.texture.isRenderTargetTexture=!0,this.texture.generateMipmaps=t.generateMipmaps!==void 0?t.generateMipmaps:!1,this.texture.minFilter=t.minFilter!==void 0?t.minFilter:rn}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;const n={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},i=new pt(5,5,5),r=new In({name:"CubemapFromEquirect",uniforms:Ii(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:At,blending:Rn});r.uniforms.tEquirect.value=t;const a=new we(i,r),o=t.minFilter;return t.minFilter===Jn&&(t.minFilter=rn),new Ed(1,10,this).update(e,a),t.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(e,t,n,i){const r=e.getRenderTarget();for(let a=0;a<6;a++)e.setRenderTarget(this,a),e.clear(t,n,i);e.setRenderTarget(r)}}class to{constructor(e,t=25e-5){this.isFogExp2=!0,this.name="",this.color=new ke(e),this.density=t}clone(){return new to(this.color,this.density)}toJSON(){return{type:"FogExp2",name:this.name,color:this.color.getHex(),density:this.density}}}class Td extends mt{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new en,this.environmentIntensity=1,this.environmentRotation=new en,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,t){return super.copy(e,t),e.background!==null&&(this.background=e.background.clone()),e.environment!==null&&(this.environment=e.environment.clone()),e.fog!==null&&(this.fog=e.fog.clone()),this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),e.overrideMaterial!==null&&(this.overrideMaterial=e.overrideMaterial.clone()),this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){const t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),this.backgroundBlurriness>0&&(t.object.backgroundBlurriness=this.backgroundBlurriness),this.backgroundIntensity!==1&&(t.object.backgroundIntensity=this.backgroundIntensity),t.object.backgroundRotation=this.backgroundRotation.toArray(),this.environmentIntensity!==1&&(t.object.environmentIntensity=this.environmentIntensity),t.object.environmentRotation=this.environmentRotation.toArray(),t}}class Ad{constructor(e,t){this.isInterleavedBuffer=!0,this.array=e,this.stride=t,this.count=e!==void 0?e.length/t:0,this.usage=Da,this.updateRanges=[],this.version=0,this.uuid=Pn()}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.array=new e.array.constructor(e.array),this.count=e.count,this.stride=e.stride,this.usage=e.usage,this}copyAt(e,t,n){e*=this.stride,n*=t.stride;for(let i=0,r=this.stride;i<r;i++)this.array[e+i]=t.array[n+i];return this}set(e,t=0){return this.array.set(e,t),this}clone(e){e.arrayBuffers===void 0&&(e.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=Pn()),e.arrayBuffers[this.array.buffer._uuid]===void 0&&(e.arrayBuffers[this.array.buffer._uuid]=this.array.slice(0).buffer);const t=new this.array.constructor(e.arrayBuffers[this.array.buffer._uuid]),n=new this.constructor(t,this.stride);return n.setUsage(this.usage),n}onUpload(e){return this.onUploadCallback=e,this}toJSON(e){return e.arrayBuffers===void 0&&(e.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=Pn()),e.arrayBuffers[this.array.buffer._uuid]===void 0&&(e.arrayBuffers[this.array.buffer._uuid]=Array.from(new Uint32Array(this.array.buffer))),{uuid:this.uuid,buffer:this.array.buffer._uuid,type:this.array.constructor.name,stride:this.stride}}}const Ct=new I;class Js{constructor(e,t,n,i=!1){this.isInterleavedBufferAttribute=!0,this.name="",this.data=e,this.itemSize=t,this.offset=n,this.normalized=i}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(e){this.data.needsUpdate=e}applyMatrix4(e){for(let t=0,n=this.data.count;t<n;t++)Ct.fromBufferAttribute(this,t),Ct.applyMatrix4(e),this.setXYZ(t,Ct.x,Ct.y,Ct.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)Ct.fromBufferAttribute(this,t),Ct.applyNormalMatrix(e),this.setXYZ(t,Ct.x,Ct.y,Ct.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)Ct.fromBufferAttribute(this,t),Ct.transformDirection(e),this.setXYZ(t,Ct.x,Ct.y,Ct.z);return this}getComponent(e,t){let n=this.array[e*this.data.stride+this.offset+t];return this.normalized&&(n=sn(n,this.array)),n}setComponent(e,t,n){return this.normalized&&(n=tt(n,this.array)),this.data.array[e*this.data.stride+this.offset+t]=n,this}setX(e,t){return this.normalized&&(t=tt(t,this.array)),this.data.array[e*this.data.stride+this.offset]=t,this}setY(e,t){return this.normalized&&(t=tt(t,this.array)),this.data.array[e*this.data.stride+this.offset+1]=t,this}setZ(e,t){return this.normalized&&(t=tt(t,this.array)),this.data.array[e*this.data.stride+this.offset+2]=t,this}setW(e,t){return this.normalized&&(t=tt(t,this.array)),this.data.array[e*this.data.stride+this.offset+3]=t,this}getX(e){let t=this.data.array[e*this.data.stride+this.offset];return this.normalized&&(t=sn(t,this.array)),t}getY(e){let t=this.data.array[e*this.data.stride+this.offset+1];return this.normalized&&(t=sn(t,this.array)),t}getZ(e){let t=this.data.array[e*this.data.stride+this.offset+2];return this.normalized&&(t=sn(t,this.array)),t}getW(e){let t=this.data.array[e*this.data.stride+this.offset+3];return this.normalized&&(t=sn(t,this.array)),t}setXY(e,t,n){return e=e*this.data.stride+this.offset,this.normalized&&(t=tt(t,this.array),n=tt(n,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=n,this}setXYZ(e,t,n,i){return e=e*this.data.stride+this.offset,this.normalized&&(t=tt(t,this.array),n=tt(n,this.array),i=tt(i,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=i,this}setXYZW(e,t,n,i,r){return e=e*this.data.stride+this.offset,this.normalized&&(t=tt(t,this.array),n=tt(n,this.array),i=tt(i,this.array),r=tt(r,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=i,this.data.array[e+3]=r,this}clone(e){if(e===void 0){console.log("THREE.InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.");const t=[];for(let n=0;n<this.count;n++){const i=n*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)t.push(this.data.array[i+r])}return new Qt(new this.array.constructor(t),this.itemSize,this.normalized)}else return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.clone(e)),new Js(e.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(e){if(e===void 0){console.log("THREE.InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.");const t=[];for(let n=0;n<this.count;n++){const i=n*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)t.push(this.data.array[i+r])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:t,normalized:this.normalized}}else return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.toJSON(e)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}}class nr extends tn{constructor(e){super(),this.isSpriteMaterial=!0,this.type="SpriteMaterial",this.color=new ke(16777215),this.map=null,this.alphaMap=null,this.rotation=0,this.sizeAttenuation=!0,this.transparent=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.rotation=e.rotation,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}}let _i;const Vi=new I,vi=new I,yi=new I,xi=new De,Gi=new De,wc=new at,ws=new I,Wi=new I,Ts=new I,jo=new De,Ir=new De,Zo=new De;class no extends mt{constructor(e=new nr){if(super(),this.isSprite=!0,this.type="Sprite",_i===void 0){_i=new bt;const t=new Float32Array([-.5,-.5,0,0,0,.5,-.5,0,1,0,.5,.5,0,1,1,-.5,.5,0,0,1]),n=new Ad(t,5);_i.setIndex([0,1,2,0,2,3]),_i.setAttribute("position",new Js(n,3,0,!1)),_i.setAttribute("uv",new Js(n,2,3,!1))}this.geometry=_i,this.material=e,this.center=new De(.5,.5)}raycast(e,t){e.camera===null&&console.error('THREE.Sprite: "Raycaster.camera" needs to be set in order to raycast against sprites.'),vi.setFromMatrixScale(this.matrixWorld),wc.copy(e.camera.matrixWorld),this.modelViewMatrix.multiplyMatrices(e.camera.matrixWorldInverse,this.matrixWorld),yi.setFromMatrixPosition(this.modelViewMatrix),e.camera.isPerspectiveCamera&&this.material.sizeAttenuation===!1&&vi.multiplyScalar(-yi.z);const n=this.material.rotation;let i,r;n!==0&&(r=Math.cos(n),i=Math.sin(n));const a=this.center;As(ws.set(-.5,-.5,0),yi,a,vi,i,r),As(Wi.set(.5,-.5,0),yi,a,vi,i,r),As(Ts.set(.5,.5,0),yi,a,vi,i,r),jo.set(0,0),Ir.set(1,0),Zo.set(1,1);let o=e.ray.intersectTriangle(ws,Wi,Ts,!1,Vi);if(o===null&&(As(Wi.set(-.5,.5,0),yi,a,vi,i,r),Ir.set(0,1),o=e.ray.intersectTriangle(ws,Ts,Wi,!1,Vi),o===null))return;const l=e.ray.origin.distanceTo(Vi);l<e.near||l>e.far||t.push({distance:l,point:Vi.clone(),uv:Gt.getInterpolation(Vi,ws,Wi,Ts,jo,Ir,Zo,new De),face:null,object:this})}copy(e,t){return super.copy(e,t),e.center!==void 0&&this.center.copy(e.center),this.material=e.material,this}}function As(s,e,t,n,i,r){xi.subVectors(s,t).addScalar(.5).multiply(n),i!==void 0?(Gi.x=r*xi.x-i*xi.y,Gi.y=i*xi.x+r*xi.y):Gi.copy(xi),s.copy(e),s.x+=Gi.x,s.y+=Gi.y,s.applyMatrix4(wc)}const Ur=new I,Rd=new I,Cd=new Ne;class qn{constructor(e=new I(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,n,i){return this.normal.set(e,t,n),this.constant=i,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,n){const i=Ur.subVectors(n,t).cross(Rd.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(i,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){const e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t){const n=e.delta(Ur),i=this.normal.dot(n);if(i===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;const r=-(e.start.dot(this.normal)+this.constant)/i;return r<0||r>1?null:t.copy(e.start).addScaledVector(n,r)}intersectsLine(e){const t=this.distanceToPoint(e.start),n=this.distanceToPoint(e.end);return t<0&&n>0||n<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){const n=t||Cd.getNormalMatrix(e),i=this.coplanarPoint(Ur).applyMatrix4(e),r=this.normal.applyMatrix3(n).normalize();return this.constant=-i.dot(r),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}}const Hn=new is,Rs=new I;class io{constructor(e=new qn,t=new qn,n=new qn,i=new qn,r=new qn,a=new qn){this.planes=[e,t,n,i,r,a]}set(e,t,n,i,r,a){const o=this.planes;return o[0].copy(e),o[1].copy(t),o[2].copy(n),o[3].copy(i),o[4].copy(r),o[5].copy(a),this}copy(e){const t=this.planes;for(let n=0;n<6;n++)t[n].copy(e.planes[n]);return this}setFromProjectionMatrix(e,t=mn){const n=this.planes,i=e.elements,r=i[0],a=i[1],o=i[2],l=i[3],c=i[4],h=i[5],d=i[6],u=i[7],m=i[8],_=i[9],v=i[10],p=i[11],f=i[12],g=i[13],y=i[14],x=i[15];if(n[0].setComponents(l-r,u-c,p-m,x-f).normalize(),n[1].setComponents(l+r,u+c,p+m,x+f).normalize(),n[2].setComponents(l+a,u+h,p+_,x+g).normalize(),n[3].setComponents(l-a,u-h,p-_,x-g).normalize(),n[4].setComponents(l-o,u-d,p-v,x-y).normalize(),t===mn)n[5].setComponents(l+o,u+d,p+v,x+y).normalize();else if(t===Zs)n[5].setComponents(o,d,v,y).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),Hn.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{const t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),Hn.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(Hn)}intersectsSprite(e){return Hn.center.set(0,0,0),Hn.radius=.7071067811865476,Hn.applyMatrix4(e.matrixWorld),this.intersectsSphere(Hn)}intersectsSphere(e){const t=this.planes,n=e.center,i=-e.radius;for(let r=0;r<6;r++)if(t[r].distanceToPoint(n)<i)return!1;return!0}intersectsBox(e){const t=this.planes;for(let n=0;n<6;n++){const i=t[n];if(Rs.x=i.normal.x>0?e.max.x:e.min.x,Rs.y=i.normal.y>0?e.max.y:e.min.y,Rs.z=i.normal.z>0?e.max.z:e.min.z,i.distanceToPoint(Rs)<0)return!1}return!0}containsPoint(e){const t=this.planes;for(let n=0;n<6;n++)if(t[n].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}}class Gs extends tn{constructor(e){super(),this.isLineBasicMaterial=!0,this.type="LineBasicMaterial",this.color=new ke(16777215),this.map=null,this.linewidth=1,this.linecap="round",this.linejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.linewidth=e.linewidth,this.linecap=e.linecap,this.linejoin=e.linejoin,this.fog=e.fog,this}}const Qs=new I,er=new I,Ko=new at,Xi=new eo,Cs=new is,Fr=new I,Jo=new I;class Pd extends mt{constructor(e=new bt,t=new Gs){super(),this.isLine=!0,this.type="Line",this.geometry=e,this.material=t,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}computeLineDistances(){const e=this.geometry;if(e.index===null){const t=e.attributes.position,n=[0];for(let i=1,r=t.count;i<r;i++)Qs.fromBufferAttribute(t,i-1),er.fromBufferAttribute(t,i),n[i]=n[i-1],n[i]+=Qs.distanceTo(er);e.setAttribute("lineDistance",new Je(n,1))}else console.warn("THREE.Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}raycast(e,t){const n=this.geometry,i=this.matrixWorld,r=e.params.Line.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),Cs.copy(n.boundingSphere),Cs.applyMatrix4(i),Cs.radius+=r,e.ray.intersectsSphere(Cs)===!1)return;Ko.copy(i).invert(),Xi.copy(e.ray).applyMatrix4(Ko);const o=r/((this.scale.x+this.scale.y+this.scale.z)/3),l=o*o,c=this.isLineSegments?2:1,h=n.index,u=n.attributes.position;if(h!==null){const m=Math.max(0,a.start),_=Math.min(h.count,a.start+a.count);for(let v=m,p=_-1;v<p;v+=c){const f=h.getX(v),g=h.getX(v+1),y=Ps(this,e,Xi,l,f,g);y&&t.push(y)}if(this.isLineLoop){const v=h.getX(_-1),p=h.getX(m),f=Ps(this,e,Xi,l,v,p);f&&t.push(f)}}else{const m=Math.max(0,a.start),_=Math.min(u.count,a.start+a.count);for(let v=m,p=_-1;v<p;v+=c){const f=Ps(this,e,Xi,l,v,v+1);f&&t.push(f)}if(this.isLineLoop){const v=Ps(this,e,Xi,l,_-1,m);v&&t.push(v)}}}updateMorphTargets(){const t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){const i=t[n[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=i.length;r<a;r++){const o=i[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}}function Ps(s,e,t,n,i,r){const a=s.geometry.attributes.position;if(Qs.fromBufferAttribute(a,i),er.fromBufferAttribute(a,r),t.distanceSqToSegment(Qs,er,Fr,Jo)>n)return;Fr.applyMatrix4(s.matrixWorld);const l=e.ray.origin.distanceTo(Fr);if(!(l<e.near||l>e.far))return{distance:l,point:Jo.clone().applyMatrix4(s.matrixWorld),index:i,face:null,faceIndex:null,barycoord:null,object:s}}const Qo=new I,el=new I;class tl extends Pd{constructor(e,t){super(e,t),this.isLineSegments=!0,this.type="LineSegments"}computeLineDistances(){const e=this.geometry;if(e.index===null){const t=e.attributes.position,n=[];for(let i=0,r=t.count;i<r;i+=2)Qo.fromBufferAttribute(t,i),el.fromBufferAttribute(t,i+1),n[i]=i===0?0:n[i-1],n[i+1]=n[i]+Qo.distanceTo(el);e.setAttribute("lineDistance",new Je(n,1))}else console.warn("THREE.LineSegments.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}}class qi extends tn{constructor(e){super(),this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new ke(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.size=e.size,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}}const nl=new at,Ua=new eo,Ls=new is,Ds=new I;class Nr extends mt{constructor(e=new bt,t=new qi){super(),this.isPoints=!0,this.type="Points",this.geometry=e,this.material=t,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}raycast(e,t){const n=this.geometry,i=this.matrixWorld,r=e.params.Points.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),Ls.copy(n.boundingSphere),Ls.applyMatrix4(i),Ls.radius+=r,e.ray.intersectsSphere(Ls)===!1)return;nl.copy(i).invert(),Ua.copy(e.ray).applyMatrix4(nl);const o=r/((this.scale.x+this.scale.y+this.scale.z)/3),l=o*o,c=n.index,d=n.attributes.position;if(c!==null){const u=Math.max(0,a.start),m=Math.min(c.count,a.start+a.count);for(let _=u,v=m;_<v;_++){const p=c.getX(_);Ds.fromBufferAttribute(d,p),il(Ds,p,l,i,e,t,this)}}else{const u=Math.max(0,a.start),m=Math.min(d.count,a.start+a.count);for(let _=u,v=m;_<v;_++)Ds.fromBufferAttribute(d,_),il(Ds,_,l,i,e,t,this)}}updateMorphTargets(){const t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){const i=t[n[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=i.length;r<a;r++){const o=i[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}}function il(s,e,t,n,i,r,a){const o=Ua.distanceSqToPoint(s);if(o<t){const l=new I;Ua.closestPointToPoint(s,l),l.applyMatrix4(n);const c=i.ray.origin.distanceTo(l);if(c<i.near||c>i.far)return;r.push({distance:c,distanceToRay:Math.sqrt(o),point:l,index:e,face:null,faceIndex:null,barycoord:null,object:a})}}class gt extends mt{constructor(){super(),this.isGroup=!0,this.type="Group"}}class ss extends Dt{constructor(e,t,n,i,r,a,o,l,c){super(e,t,n,i,r,a,o,l,c),this.isCanvasTexture=!0,this.needsUpdate=!0}}class Tc extends Dt{constructor(e,t,n,i,r,a,o,l,c,h=wi){if(h!==wi&&h!==Li)throw new Error("DepthTexture format must be either THREE.DepthFormat or THREE.DepthStencilFormat");n===void 0&&h===wi&&(n=ei),n===void 0&&h===Li&&(n=Pi),super(null,i,r,a,o,l,h,n,c),this.isDepthTexture=!0,this.image={width:e,height:t},this.magFilter=o!==void 0?o:Jt,this.minFilter=l!==void 0?l:Jt,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.compareFunction=e.compareFunction,this}toJSON(e){const t=super.toJSON(e);return this.compareFunction!==null&&(t.compareFunction=this.compareFunction),t}}class ir extends bt{constructor(e=1,t=32,n=0,i=Math.PI*2){super(),this.type="CircleGeometry",this.parameters={radius:e,segments:t,thetaStart:n,thetaLength:i},t=Math.max(3,t);const r=[],a=[],o=[],l=[],c=new I,h=new De;a.push(0,0,0),o.push(0,0,1),l.push(.5,.5);for(let d=0,u=3;d<=t;d++,u+=3){const m=n+d/t*i;c.x=e*Math.cos(m),c.y=e*Math.sin(m),a.push(c.x,c.y,c.z),o.push(0,0,1),h.x=(a[u]/e+1)/2,h.y=(a[u+1]/e+1)/2,l.push(h.x,h.y)}for(let d=1;d<=t;d++)r.push(d,d+1,0);this.setIndex(r),this.setAttribute("position",new Je(a,3)),this.setAttribute("normal",new Je(o,3)),this.setAttribute("uv",new Je(l,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new ir(e.radius,e.segments,e.thetaStart,e.thetaLength)}}class _n extends bt{constructor(e=1,t=1,n=1,i=32,r=1,a=!1,o=0,l=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:e,radiusBottom:t,height:n,radialSegments:i,heightSegments:r,openEnded:a,thetaStart:o,thetaLength:l};const c=this;i=Math.floor(i),r=Math.floor(r);const h=[],d=[],u=[],m=[];let _=0;const v=[],p=n/2;let f=0;g(),a===!1&&(e>0&&y(!0),t>0&&y(!1)),this.setIndex(h),this.setAttribute("position",new Je(d,3)),this.setAttribute("normal",new Je(u,3)),this.setAttribute("uv",new Je(m,2));function g(){const x=new I,T=new I;let w=0;const A=(t-e)/n;for(let C=0;C<=r;C++){const E=[],M=C/r,P=M*(t-e)+e;for(let B=0;B<=i;B++){const z=B/i,X=z*l+o,Y=Math.sin(X),W=Math.cos(X);T.x=P*Y,T.y=-M*n+p,T.z=P*W,d.push(T.x,T.y,T.z),x.set(Y,A,W).normalize(),u.push(x.x,x.y,x.z),m.push(z,1-M),E.push(_++)}v.push(E)}for(let C=0;C<i;C++)for(let E=0;E<r;E++){const M=v[E][C],P=v[E+1][C],B=v[E+1][C+1],z=v[E][C+1];(e>0||E!==0)&&(h.push(M,P,z),w+=3),(t>0||E!==r-1)&&(h.push(P,B,z),w+=3)}c.addGroup(f,w,0),f+=w}function y(x){const T=_,w=new De,A=new I;let C=0;const E=x===!0?e:t,M=x===!0?1:-1;for(let B=1;B<=i;B++)d.push(0,p*M,0),u.push(0,M,0),m.push(.5,.5),_++;const P=_;for(let B=0;B<=i;B++){const X=B/i*l+o,Y=Math.cos(X),W=Math.sin(X);A.x=E*W,A.y=p*M,A.z=E*Y,d.push(A.x,A.y,A.z),u.push(0,M,0),w.x=Y*.5+.5,w.y=W*.5*M+.5,m.push(w.x,w.y),_++}for(let B=0;B<i;B++){const z=T+B,X=P+B;x===!0?h.push(X,X+1,z):h.push(X+1,X,z),C+=3}c.addGroup(f,C,x===!0?1:2),f+=C}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new _n(e.radiusTop,e.radiusBottom,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}}class Ui extends _n{constructor(e=1,t=1,n=32,i=1,r=!1,a=0,o=Math.PI*2){super(0,e,t,n,i,r,a,o),this.type="ConeGeometry",this.parameters={radius:e,height:t,radialSegments:n,heightSegments:i,openEnded:r,thetaStart:a,thetaLength:o}}static fromJSON(e){return new Ui(e.radius,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}}class so extends bt{constructor(e=[],t=[],n=1,i=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:e,indices:t,radius:n,detail:i};const r=[],a=[];o(i),c(n),h(),this.setAttribute("position",new Je(r,3)),this.setAttribute("normal",new Je(r.slice(),3)),this.setAttribute("uv",new Je(a,2)),i===0?this.computeVertexNormals():this.normalizeNormals();function o(g){const y=new I,x=new I,T=new I;for(let w=0;w<t.length;w+=3)m(t[w+0],y),m(t[w+1],x),m(t[w+2],T),l(y,x,T,g)}function l(g,y,x,T){const w=T+1,A=[];for(let C=0;C<=w;C++){A[C]=[];const E=g.clone().lerp(x,C/w),M=y.clone().lerp(x,C/w),P=w-C;for(let B=0;B<=P;B++)B===0&&C===w?A[C][B]=E:A[C][B]=E.clone().lerp(M,B/P)}for(let C=0;C<w;C++)for(let E=0;E<2*(w-C)-1;E++){const M=Math.floor(E/2);E%2===0?(u(A[C][M+1]),u(A[C+1][M]),u(A[C][M])):(u(A[C][M+1]),u(A[C+1][M+1]),u(A[C+1][M]))}}function c(g){const y=new I;for(let x=0;x<r.length;x+=3)y.x=r[x+0],y.y=r[x+1],y.z=r[x+2],y.normalize().multiplyScalar(g),r[x+0]=y.x,r[x+1]=y.y,r[x+2]=y.z}function h(){const g=new I;for(let y=0;y<r.length;y+=3){g.x=r[y+0],g.y=r[y+1],g.z=r[y+2];const x=p(g)/2/Math.PI+.5,T=f(g)/Math.PI+.5;a.push(x,1-T)}_(),d()}function d(){for(let g=0;g<a.length;g+=6){const y=a[g+0],x=a[g+2],T=a[g+4],w=Math.max(y,x,T),A=Math.min(y,x,T);w>.9&&A<.1&&(y<.2&&(a[g+0]+=1),x<.2&&(a[g+2]+=1),T<.2&&(a[g+4]+=1))}}function u(g){r.push(g.x,g.y,g.z)}function m(g,y){const x=g*3;y.x=e[x+0],y.y=e[x+1],y.z=e[x+2]}function _(){const g=new I,y=new I,x=new I,T=new I,w=new De,A=new De,C=new De;for(let E=0,M=0;E<r.length;E+=9,M+=6){g.set(r[E+0],r[E+1],r[E+2]),y.set(r[E+3],r[E+4],r[E+5]),x.set(r[E+6],r[E+7],r[E+8]),w.set(a[M+0],a[M+1]),A.set(a[M+2],a[M+3]),C.set(a[M+4],a[M+5]),T.copy(g).add(y).add(x).divideScalar(3);const P=p(T);v(w,M+0,g,P),v(A,M+2,y,P),v(C,M+4,x,P)}}function v(g,y,x,T){T<0&&g.x===1&&(a[y]=g.x-1),x.x===0&&x.z===0&&(a[y]=T/2/Math.PI+.5)}function p(g){return Math.atan2(g.z,-g.x)}function f(g){return Math.atan2(-g.y,Math.sqrt(g.x*g.x+g.z*g.z))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new so(e.vertices,e.indices,e.radius,e.details)}}class ro extends so{constructor(e=1,t=0){const n=(1+Math.sqrt(5))/2,i=1/n,r=[-1,-1,-1,-1,-1,1,-1,1,-1,-1,1,1,1,-1,-1,1,-1,1,1,1,-1,1,1,1,0,-i,-n,0,-i,n,0,i,-n,0,i,n,-i,-n,0,-i,n,0,i,-n,0,i,n,0,-n,0,-i,n,0,-i,-n,0,i,n,0,i],a=[3,11,7,3,7,15,3,15,13,7,19,17,7,17,6,7,6,15,17,4,8,17,8,10,17,10,6,8,0,16,8,16,2,8,2,10,0,12,1,0,1,18,0,18,16,6,10,2,6,2,13,6,13,15,2,16,18,2,18,3,2,3,13,18,1,9,18,9,11,18,11,3,4,14,12,4,12,0,4,0,8,11,9,5,11,5,19,11,19,7,19,5,14,19,14,4,19,4,17,1,12,14,1,14,5,1,5,9];super(r,a,e,t),this.type="DodecahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new ro(e.radius,e.detail)}}class ni extends bt{constructor(e=1,t=1,n=1,i=1){super(),this.type="PlaneGeometry",this.parameters={width:e,height:t,widthSegments:n,heightSegments:i};const r=e/2,a=t/2,o=Math.floor(n),l=Math.floor(i),c=o+1,h=l+1,d=e/o,u=t/l,m=[],_=[],v=[],p=[];for(let f=0;f<h;f++){const g=f*u-a;for(let y=0;y<c;y++){const x=y*d-r;_.push(x,-g,0),v.push(0,0,1),p.push(y/o),p.push(1-f/l)}}for(let f=0;f<l;f++)for(let g=0;g<o;g++){const y=g+c*f,x=g+c*(f+1),T=g+1+c*(f+1),w=g+1+c*f;m.push(y,x,w),m.push(x,T,w)}this.setIndex(m),this.setAttribute("position",new Je(_,3)),this.setAttribute("normal",new Je(v,3)),this.setAttribute("uv",new Je(p,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new ni(e.width,e.height,e.widthSegments,e.heightSegments)}}class Qn extends bt{constructor(e=.5,t=1,n=32,i=1,r=0,a=Math.PI*2){super(),this.type="RingGeometry",this.parameters={innerRadius:e,outerRadius:t,thetaSegments:n,phiSegments:i,thetaStart:r,thetaLength:a},n=Math.max(3,n),i=Math.max(1,i);const o=[],l=[],c=[],h=[];let d=e;const u=(t-e)/i,m=new I,_=new De;for(let v=0;v<=i;v++){for(let p=0;p<=n;p++){const f=r+p/n*a;m.x=d*Math.cos(f),m.y=d*Math.sin(f),l.push(m.x,m.y,m.z),c.push(0,0,1),_.x=(m.x/t+1)/2,_.y=(m.y/t+1)/2,h.push(_.x,_.y)}d+=u}for(let v=0;v<i;v++){const p=v*(n+1);for(let f=0;f<n;f++){const g=f+p,y=g,x=g+n+1,T=g+n+2,w=g+1;o.push(y,x,w),o.push(x,T,w)}}this.setIndex(o),this.setAttribute("position",new Je(l,3)),this.setAttribute("normal",new Je(c,3)),this.setAttribute("uv",new Je(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new Qn(e.innerRadius,e.outerRadius,e.thetaSegments,e.phiSegments,e.thetaStart,e.thetaLength)}}class ao extends bt{constructor(e=1,t=32,n=16,i=0,r=Math.PI*2,a=0,o=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:e,widthSegments:t,heightSegments:n,phiStart:i,phiLength:r,thetaStart:a,thetaLength:o},t=Math.max(3,Math.floor(t)),n=Math.max(2,Math.floor(n));const l=Math.min(a+o,Math.PI);let c=0;const h=[],d=new I,u=new I,m=[],_=[],v=[],p=[];for(let f=0;f<=n;f++){const g=[],y=f/n;let x=0;f===0&&a===0?x=.5/t:f===n&&l===Math.PI&&(x=-.5/t);for(let T=0;T<=t;T++){const w=T/t;d.x=-e*Math.cos(i+w*r)*Math.sin(a+y*o),d.y=e*Math.cos(a+y*o),d.z=e*Math.sin(i+w*r)*Math.sin(a+y*o),_.push(d.x,d.y,d.z),u.copy(d).normalize(),v.push(u.x,u.y,u.z),p.push(w+x,1-y),g.push(c++)}h.push(g)}for(let f=0;f<n;f++)for(let g=0;g<t;g++){const y=h[f][g+1],x=h[f][g],T=h[f+1][g],w=h[f+1][g+1];(f!==0||a>0)&&m.push(y,x,w),(f!==n-1||l<Math.PI)&&m.push(x,T,w)}this.setIndex(m),this.setAttribute("position",new Je(_,3)),this.setAttribute("normal",new Je(v,3)),this.setAttribute("uv",new Je(p,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new ao(e.radius,e.widthSegments,e.heightSegments,e.phiStart,e.phiLength,e.thetaStart,e.thetaLength)}}class rt extends tn{constructor(e){super(),this.isMeshStandardMaterial=!0,this.type="MeshStandardMaterial",this.defines={STANDARD:""},this.color=new ke(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new ke(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Qa,this.normalScale=new De(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new en,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.defines={STANDARD:""},this.color.copy(e.color),this.roughness=e.roughness,this.metalness=e.metalness,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.roughnessMap=e.roughnessMap,this.metalnessMap=e.metalnessMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.envMapIntensity=e.envMapIntensity,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}}class Ld extends tn{constructor(e){super(),this.isMeshPhongMaterial=!0,this.type="MeshPhongMaterial",this.color=new ke(16777215),this.specular=new ke(1118481),this.shininess=30,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new ke(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Qa,this.normalScale=new De(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new en,this.combine=qa,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.specular.copy(e.specular),this.shininess=e.shininess,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}}class Dd extends tn{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=Gh,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}}class Id extends tn{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}}const sl={enabled:!1,files:{},add:function(s,e){this.enabled!==!1&&(this.files[s]=e)},get:function(s){if(this.enabled!==!1)return this.files[s]},remove:function(s){delete this.files[s]},clear:function(){this.files={}}};class Ud{constructor(e,t,n){const i=this;let r=!1,a=0,o=0,l;const c=[];this.onStart=void 0,this.onLoad=e,this.onProgress=t,this.onError=n,this.itemStart=function(h){o++,r===!1&&i.onStart!==void 0&&i.onStart(h,a,o),r=!0},this.itemEnd=function(h){a++,i.onProgress!==void 0&&i.onProgress(h,a,o),a===o&&(r=!1,i.onLoad!==void 0&&i.onLoad())},this.itemError=function(h){i.onError!==void 0&&i.onError(h)},this.resolveURL=function(h){return l?l(h):h},this.setURLModifier=function(h){return l=h,this},this.addHandler=function(h,d){return c.push(h,d),this},this.removeHandler=function(h){const d=c.indexOf(h);return d!==-1&&c.splice(d,2),this},this.getHandler=function(h){for(let d=0,u=c.length;d<u;d+=2){const m=c[d],_=c[d+1];if(m.global&&(m.lastIndex=0),m.test(h))return _}return null}}}const Fd=new Ud;class oo{constructor(e){this.manager=e!==void 0?e:Fd,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={}}load(){}loadAsync(e,t){const n=this;return new Promise(function(i,r){n.load(e,i,t,r)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}}oo.DEFAULT_MATERIAL_NAME="__DEFAULT";const un={};class Nd extends Error{constructor(e,t){super(e),this.response=t}}class kd extends oo{constructor(e){super(e)}load(e,t,n,i){e===void 0&&(e=""),this.path!==void 0&&(e=this.path+e),e=this.manager.resolveURL(e);const r=sl.get(e);if(r!==void 0)return this.manager.itemStart(e),setTimeout(()=>{t&&t(r),this.manager.itemEnd(e)},0),r;if(un[e]!==void 0){un[e].push({onLoad:t,onProgress:n,onError:i});return}un[e]=[],un[e].push({onLoad:t,onProgress:n,onError:i});const a=new Request(e,{headers:new Headers(this.requestHeader),credentials:this.withCredentials?"include":"same-origin"}),o=this.mimeType,l=this.responseType;fetch(a).then(c=>{if(c.status===200||c.status===0){if(c.status===0&&console.warn("THREE.FileLoader: HTTP Status 0 received."),typeof ReadableStream>"u"||c.body===void 0||c.body.getReader===void 0)return c;const h=un[e],d=c.body.getReader(),u=c.headers.get("X-File-Size")||c.headers.get("Content-Length"),m=u?parseInt(u):0,_=m!==0;let v=0;const p=new ReadableStream({start(f){g();function g(){d.read().then(({done:y,value:x})=>{if(y)f.close();else{v+=x.byteLength;const T=new ProgressEvent("progress",{lengthComputable:_,loaded:v,total:m});for(let w=0,A=h.length;w<A;w++){const C=h[w];C.onProgress&&C.onProgress(T)}f.enqueue(x),g()}},y=>{f.error(y)})}}});return new Response(p)}else throw new Nd(`fetch for "${c.url}" responded with ${c.status}: ${c.statusText}`,c)}).then(c=>{switch(l){case"arraybuffer":return c.arrayBuffer();case"blob":return c.blob();case"document":return c.text().then(h=>new DOMParser().parseFromString(h,o));case"json":return c.json();default:if(o===void 0)return c.text();{const d=/charset="?([^;"\s]*)"?/i.exec(o),u=d&&d[1]?d[1].toLowerCase():void 0,m=new TextDecoder(u);return c.arrayBuffer().then(_=>m.decode(_))}}}).then(c=>{sl.add(e,c);const h=un[e];delete un[e];for(let d=0,u=h.length;d<u;d++){const m=h[d];m.onLoad&&m.onLoad(c)}}).catch(c=>{const h=un[e];if(h===void 0)throw this.manager.itemError(e),c;delete un[e];for(let d=0,u=h.length;d<u;d++){const m=h[d];m.onError&&m.onError(c)}this.manager.itemError(e)}).finally(()=>{this.manager.itemEnd(e)}),this.manager.itemStart(e)}setResponseType(e){return this.responseType=e,this}setMimeType(e){return this.mimeType=e,this}}class Ac extends mt{constructor(e,t=1){super(),this.isLight=!0,this.type="Light",this.color=new ke(e),this.intensity=t}dispose(){}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){const t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,this.groundColor!==void 0&&(t.object.groundColor=this.groundColor.getHex()),this.distance!==void 0&&(t.object.distance=this.distance),this.angle!==void 0&&(t.object.angle=this.angle),this.decay!==void 0&&(t.object.decay=this.decay),this.penumbra!==void 0&&(t.object.penumbra=this.penumbra),this.shadow!==void 0&&(t.object.shadow=this.shadow.toJSON()),this.target!==void 0&&(t.object.target=this.target.uuid),t}}class Od extends Ac{constructor(e,t,n){super(e,n),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(mt.DEFAULT_UP),this.updateMatrix(),this.groundColor=new ke(t)}copy(e,t){return super.copy(e,t),this.groundColor.copy(e.groundColor),this}}const kr=new at,rl=new I,al=new I;class Bd{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new De(512,512),this.map=null,this.mapPass=null,this.matrix=new at,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new io,this._frameExtents=new De(1,1),this._viewportCount=1,this._viewports=[new dt(0,0,1,1)]}getViewportCount(){return this._viewportCount}getFrustum(){return this._frustum}updateMatrices(e){const t=this.camera,n=this.matrix;rl.setFromMatrixPosition(e.matrixWorld),t.position.copy(rl),al.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(al),t.updateMatrixWorld(),kr.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),this._frustum.setFromProjectionMatrix(kr),n.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),n.multiply(kr)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.mapSize.copy(e.mapSize),this}clone(){return new this.constructor().copy(this)}toJSON(){const e={};return this.intensity!==1&&(e.intensity=this.intensity),this.bias!==0&&(e.bias=this.bias),this.normalBias!==0&&(e.normalBias=this.normalBias),this.radius!==1&&(e.radius=this.radius),(this.mapSize.x!==512||this.mapSize.y!==512)&&(e.mapSize=this.mapSize.toArray()),e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}}class Rc extends bc{constructor(e=-1,t=1,n=1,i=-1,r=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=n,this.bottom=i,this.near=r,this.far=a,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,n,i,r,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=i,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){const e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,i=(this.top+this.bottom)/2;let r=n-e,a=n+e,o=i+t,l=i-t;if(this.view!==null&&this.view.enabled){const c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=c*this.view.offsetX,a=r+c*this.view.width,o-=h*this.view.offsetY,l=o-h*this.view.height}this.projectionMatrix.makeOrthographic(r,a,o,l,this.near,this.far,this.coordinateSystem),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){const t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}}class zd extends Bd{constructor(){super(new Rc(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}}class ol extends Ac{constructor(e,t){super(e,t),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(mt.DEFAULT_UP),this.updateMatrix(),this.target=new mt,this.shadow=new zd}dispose(){this.shadow.dispose()}copy(e){return super.copy(e),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}}class Hd extends Vt{constructor(e=[]){super(),this.isArrayCamera=!0,this.cameras=e}}function ll(s,e,t,n){const i=Vd(n);switch(t){case oc:return s*e;case cc:return s*e;case hc:return s*e*2;case dc:return s*e/i.components*i.byteLength;case Za:return s*e/i.components*i.byteLength;case uc:return s*e*2/i.components*i.byteLength;case Ka:return s*e*2/i.components*i.byteLength;case lc:return s*e*3/i.components*i.byteLength;case Kt:return s*e*4/i.components*i.byteLength;case Ja:return s*e*4/i.components*i.byteLength;case Os:case Bs:return Math.floor((s+3)/4)*Math.floor((e+3)/4)*8;case zs:case Hs:return Math.floor((s+3)/4)*Math.floor((e+3)/4)*16;case oa:case ca:return Math.max(s,16)*Math.max(e,8)/4;case aa:case la:return Math.max(s,8)*Math.max(e,8)/2;case ha:case da:return Math.floor((s+3)/4)*Math.floor((e+3)/4)*8;case ua:return Math.floor((s+3)/4)*Math.floor((e+3)/4)*16;case fa:return Math.floor((s+3)/4)*Math.floor((e+3)/4)*16;case pa:return Math.floor((s+4)/5)*Math.floor((e+3)/4)*16;case ma:return Math.floor((s+4)/5)*Math.floor((e+4)/5)*16;case ga:return Math.floor((s+5)/6)*Math.floor((e+4)/5)*16;case _a:return Math.floor((s+5)/6)*Math.floor((e+5)/6)*16;case va:return Math.floor((s+7)/8)*Math.floor((e+4)/5)*16;case ya:return Math.floor((s+7)/8)*Math.floor((e+5)/6)*16;case xa:return Math.floor((s+7)/8)*Math.floor((e+7)/8)*16;case Ma:return Math.floor((s+9)/10)*Math.floor((e+4)/5)*16;case Sa:return Math.floor((s+9)/10)*Math.floor((e+5)/6)*16;case ba:return Math.floor((s+9)/10)*Math.floor((e+7)/8)*16;case Ea:return Math.floor((s+9)/10)*Math.floor((e+9)/10)*16;case wa:return Math.floor((s+11)/12)*Math.floor((e+9)/10)*16;case Ta:return Math.floor((s+11)/12)*Math.floor((e+11)/12)*16;case Vs:case Aa:case Ra:return Math.ceil(s/4)*Math.ceil(e/4)*16;case fc:case Ca:return Math.ceil(s/4)*Math.ceil(e/4)*8;case Pa:case La:return Math.ceil(s/4)*Math.ceil(e/4)*16}throw new Error(`Unable to determine texture byte length for ${t} format.`)}function Vd(s){switch(s){case vn:case sc:return{byteLength:1,components:1};case Qi:case rc:case es:return{byteLength:2,components:1};case Ya:case ja:return{byteLength:2,components:4};case ei:case $a:case pn:return{byteLength:4,components:1};case ac:return{byteLength:4,components:3}}throw new Error(`Unknown texture type ${s}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:Xa}}));typeof window<"u"&&(window.__THREE__?console.warn("WARNING: Multiple instances of Three.js being imported."):window.__THREE__=Xa);/**
 * @license
 * Copyright 2010-2024 Three.js Authors
 * SPDX-License-Identifier: MIT
 */function Cc(){let s=null,e=!1,t=null,n=null;function i(r,a){t(r,a),n=s.requestAnimationFrame(i)}return{start:function(){e!==!0&&t!==null&&(n=s.requestAnimationFrame(i),e=!0)},stop:function(){s.cancelAnimationFrame(n),e=!1},setAnimationLoop:function(r){t=r},setContext:function(r){s=r}}}function Gd(s){const e=new WeakMap;function t(o,l){const c=o.array,h=o.usage,d=c.byteLength,u=s.createBuffer();s.bindBuffer(l,u),s.bufferData(l,c,h),o.onUploadCallback();let m;if(c instanceof Float32Array)m=s.FLOAT;else if(c instanceof Uint16Array)o.isFloat16BufferAttribute?m=s.HALF_FLOAT:m=s.UNSIGNED_SHORT;else if(c instanceof Int16Array)m=s.SHORT;else if(c instanceof Uint32Array)m=s.UNSIGNED_INT;else if(c instanceof Int32Array)m=s.INT;else if(c instanceof Int8Array)m=s.BYTE;else if(c instanceof Uint8Array)m=s.UNSIGNED_BYTE;else if(c instanceof Uint8ClampedArray)m=s.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+c);return{buffer:u,type:m,bytesPerElement:c.BYTES_PER_ELEMENT,version:o.version,size:d}}function n(o,l,c){const h=l.array,d=l.updateRanges;if(s.bindBuffer(c,o),d.length===0)s.bufferSubData(c,0,h);else{d.sort((m,_)=>m.start-_.start);let u=0;for(let m=1;m<d.length;m++){const _=d[u],v=d[m];v.start<=_.start+_.count+1?_.count=Math.max(_.count,v.start+v.count-_.start):(++u,d[u]=v)}d.length=u+1;for(let m=0,_=d.length;m<_;m++){const v=d[m];s.bufferSubData(c,v.start*h.BYTES_PER_ELEMENT,h,v.start,v.count)}l.clearUpdateRanges()}l.onUploadCallback()}function i(o){return o.isInterleavedBufferAttribute&&(o=o.data),e.get(o)}function r(o){o.isInterleavedBufferAttribute&&(o=o.data);const l=e.get(o);l&&(s.deleteBuffer(l.buffer),e.delete(o))}function a(o,l){if(o.isInterleavedBufferAttribute&&(o=o.data),o.isGLBufferAttribute){const h=e.get(o);(!h||h.version<o.version)&&e.set(o,{buffer:o.buffer,type:o.type,bytesPerElement:o.elementSize,version:o.version});return}const c=e.get(o);if(c===void 0)e.set(o,t(o,l));else if(c.version<o.version){if(c.size!==o.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");n(c.buffer,o,l),c.version=o.version}}return{get:i,remove:r,update:a}}var Wd=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,Xd=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,qd=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,$d=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Yd=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,jd=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,Zd=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,Kd=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,Jd=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec3 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 ).rgb;
	}
#endif`,Qd=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,eu=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,tu=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,nu=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,iu=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,su=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,ru=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,au=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,ou=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,lu=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,cu=`#if defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#elif defined( USE_COLOR )
	diffuseColor.rgb *= vColor;
#endif`,hu=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR )
	varying vec3 vColor;
#endif`,du=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec3 vColor;
#endif`,uu=`#if defined( USE_COLOR_ALPHA )
	vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
	vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.xyz *= instanceColor.xyz;
#endif
#ifdef USE_BATCHING_COLOR
	vec3 batchingColor = getBatchingColor( getIndirectIndex( gl_DrawID ) );
	vColor.xyz *= batchingColor.xyz;
#endif`,fu=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
vec3 inverseTransformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( vec4( dir, 0.0 ) * matrix ).xyz );
}
mat3 transposeMat3( const in mat3 m ) {
	mat3 tmp;
	tmp[ 0 ] = vec3( m[ 0 ].x, m[ 1 ].x, m[ 2 ].x );
	tmp[ 1 ] = vec3( m[ 0 ].y, m[ 1 ].y, m[ 2 ].y );
	tmp[ 2 ] = vec3( m[ 0 ].z, m[ 1 ].z, m[ 2 ].z );
	return tmp;
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,pu=`#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`,mu=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
	#ifdef FLIP_SIDED
		transformedTangent = - transformedTangent;
	#endif
#endif`,gu=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,_u=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,vu=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,yu=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,xu="gl_FragColor = linearToOutputTexel( gl_FragColor );",Mu=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,Su=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * vec3( flipEnvMap * reflectVec.x, reflectVec.yz ) );
	#else
		vec4 envColor = vec4( 0.0 );
	#endif
	#ifdef ENVMAP_BLENDING_MULTIPLY
		outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_MIX )
		outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_ADD )
		outgoingLight += envColor.xyz * specularStrength * reflectivity;
	#endif
#endif`,bu=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform float flipEnvMap;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
	
#endif`,Eu=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,wu=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,Tu=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,Au=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,Ru=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,Cu=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,Pu=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,Lu=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,Du=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,Iu=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,Uu=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,Fu=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif`,Nu=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, roughness * roughness) );
			reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
#endif`,ku=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,Ou=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,Bu=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,zu=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,Hu=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor );
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = mix( min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = mix( vec3( 0.04 ), diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.07, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,Vu=`struct PhysicalMaterial {
	vec3 diffuseColor;
	float roughness;
	vec3 specularColor;
	float specularF90;
	float dispersion;
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		float v = 0.5 / ( gv + gl );
		return saturate(v);
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColor;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transposeMat3( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float a = roughness < 0.25 ? -339.2 * r2 + 161.4 * roughness - 25.9 : -8.48 * r2 + 14.3 * roughness - 9.95;
	float b = roughness < 0.25 ? 44.0 * r2 - 23.7 * roughness + 3.26 : 1.97 * r2 - 3.27 * roughness + 0.72;
	float DG = exp( a * dotNV + b ) + ( roughness < 0.25 ? 0.0 : 0.1 * ( roughness - 0.25 ) );
	return saturate( DG * RECIPROCAL_PI );
}
vec2 DFGApprox( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	const vec4 c0 = vec4( - 1, - 0.0275, - 0.572, 0.022 );
	const vec4 c1 = vec4( 1, 0.0425, 1.04, - 0.04 );
	vec4 r = roughness * c0 + c1;
	float a004 = min( r.x * r.x, exp2( - 9.28 * dotNV ) ) * r.x + r.y;
	vec2 fab = vec2( - 1.04, 1.04 ) * a004 + r.zw;
	return fab;
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColor * t2.x + ( vec3( 1.0 ) - material.specularColor ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseColor * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
	#endif
	reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
	#endif
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.iridescence, material.iridescenceFresnel, material.roughness, singleScattering, multiScattering );
	#else
		computeMultiscattering( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.roughness, singleScattering, multiScattering );
	#endif
	vec3 totalScattering = singleScattering + multiScattering;
	vec3 diffuse = material.diffuseColor * ( 1.0 - max( max( totalScattering.r, totalScattering.g ), totalScattering.b ) );
	reflectedLight.indirectSpecular += radiance * singleScattering;
	reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance;
	reflectedLight.indirectDiffuse += diffuse * cosineWeightedIrradiance;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,Gu=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		material.iridescenceFresnel = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		material.iridescenceF0 = Schlick_to_F0( material.iridescenceFresnel, 1.0, dotNVi );
	}
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,Wu=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
		iblIrradiance += getIBLIrradiance( geometryNormal );
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		radiance += getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,Xu=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,qu=`#if defined( USE_LOGDEPTHBUF )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,$u=`#if defined( USE_LOGDEPTHBUF )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Yu=`#ifdef USE_LOGDEPTHBUF
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,ju=`#ifdef USE_LOGDEPTHBUF
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,Zu=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,Ku=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,Ju=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,Qu=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,ef=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,tf=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,nf=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,sf=`#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,rf=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,af=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,of=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,lf=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,cf=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,hf=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,df=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,uf=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
	#endif
#endif`,ff=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,pf=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,mf=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,gf=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,_f=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,vf=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,yf=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return depth * ( near - far ) - near;
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return ( near * far ) / ( ( far - near ) * depth - far );
}`,xf=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,Mf=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,Sf=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,bf=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,Ef=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,wf=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,Tf=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform sampler2D pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	float texture2DCompare( sampler2D depths, vec2 uv, float compare ) {
		return step( compare, unpackRGBAToDepth( texture2D( depths, uv ) ) );
	}
	vec2 texture2DDistribution( sampler2D shadow, vec2 uv ) {
		return unpackRGBATo2Half( texture2D( shadow, uv ) );
	}
	float VSMShadow (sampler2D shadow, vec2 uv, float compare ){
		float occlusion = 1.0;
		vec2 distribution = texture2DDistribution( shadow, uv );
		float hard_shadow = step( compare , distribution.x );
		if (hard_shadow != 1.0 ) {
			float distance = compare - distribution.x ;
			float variance = max( 0.00000, distribution.y * distribution.y );
			float softness_probability = variance / (variance + distance * distance );			softness_probability = clamp( ( softness_probability - 0.3 ) / ( 0.95 - 0.3 ), 0.0, 1.0 );			occlusion = clamp( max( hard_shadow, softness_probability ), 0.0, 1.0 );
		}
		return occlusion;
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		float shadow = 1.0;
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
		bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
		if ( frustumTest ) {
		#if defined( SHADOWMAP_TYPE_PCF )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx0 = - texelSize.x * shadowRadius;
			float dy0 = - texelSize.y * shadowRadius;
			float dx1 = + texelSize.x * shadowRadius;
			float dy1 = + texelSize.y * shadowRadius;
			float dx2 = dx0 / 2.0;
			float dy2 = dy0 / 2.0;
			float dx3 = dx1 / 2.0;
			float dy3 = dy1 / 2.0;
			shadow = (
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy1 ), shadowCoord.z )
			) * ( 1.0 / 17.0 );
		#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx = texelSize.x;
			float dy = texelSize.y;
			vec2 uv = shadowCoord.xy;
			vec2 f = fract( uv * shadowMapSize + 0.5 );
			uv -= f * texelSize;
			shadow = (
				texture2DCompare( shadowMap, uv, shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, 0.0 ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 0.0 ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, dy ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 0.0, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( texture2DCompare( shadowMap, uv + vec2( dx, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( dx, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( mix( texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ),
						  f.x ),
					 mix( texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 2.0 * dy ), shadowCoord.z ),
						  f.x ),
					 f.y )
			) * ( 1.0 / 9.0 );
		#elif defined( SHADOWMAP_TYPE_VSM )
			shadow = VSMShadow( shadowMap, shadowCoord.xy, shadowCoord.z );
		#else
			shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
		#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	vec2 cubeToUV( vec3 v, float texelSizeY ) {
		vec3 absV = abs( v );
		float scaleToCube = 1.0 / max( absV.x, max( absV.y, absV.z ) );
		absV *= scaleToCube;
		v *= scaleToCube * ( 1.0 - 2.0 * texelSizeY );
		vec2 planar = v.xy;
		float almostATexel = 1.5 * texelSizeY;
		float almostOne = 1.0 - almostATexel;
		if ( absV.z >= almostOne ) {
			if ( v.z > 0.0 )
				planar.x = 4.0 - v.x;
		} else if ( absV.x >= almostOne ) {
			float signX = sign( v.x );
			planar.x = v.z * signX + 2.0 * signX;
		} else if ( absV.y >= almostOne ) {
			float signY = sign( v.y );
			planar.x = v.x + 2.0 * signY + 2.0;
			planar.y = v.z * signY - 2.0;
		}
		return vec2( 0.125, 0.25 ) * planar + vec2( 0.375, 0.75 );
	}
	float getPointShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		
		float lightToPositionLength = length( lightToPosition );
		if ( lightToPositionLength - shadowCameraFar <= 0.0 && lightToPositionLength - shadowCameraNear >= 0.0 ) {
			float dp = ( lightToPositionLength - shadowCameraNear ) / ( shadowCameraFar - shadowCameraNear );			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			vec2 texelSize = vec2( 1.0 ) / ( shadowMapSize * vec2( 4.0, 2.0 ) );
			#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT ) || defined( SHADOWMAP_TYPE_VSM )
				vec2 offset = vec2( - 1, 1 ) * shadowRadius * texelSize.y;
				shadow = (
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxx, texelSize.y ), dp )
				) * ( 1.0 / 9.0 );
			#else
				shadow = texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp );
			#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
#endif`,Af=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,Rf=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,Cf=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,Pf=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,Lf=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,Df=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,If=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,Uf=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,Ff=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,Nf=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,kf=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,Of=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = inverseTransformDirection( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseColor, material.specularColor, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,Bf=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,zf=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,Hf=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,Vf=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,Gf=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`;const Wf=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,Xf=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,qf=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,$f=`#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float flipEnvMap;
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, backgroundRotation * vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, backgroundRotation * vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Yf=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,jf=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Zf=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,Kf=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	float fragCoordZ = 0.5 * vHighPrecisionZW[0] / vHighPrecisionZW[1] + 0.5;
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,Jf=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,Qf=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main () {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = packDepthToRGBA( dist );
}`,ep=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,tp=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,np=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,ip=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,sp=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,rp=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,ap=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,op=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,lp=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,cp=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,hp=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,dp=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <packing>
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( packNormalToRGB( normal ), diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,up=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,fp=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,pp=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,mp=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
		float sheenEnergyComp = 1.0 - 0.157 * max3( material.sheenColor );
		outgoingLight = outgoingLight * sheenEnergyComp + sheenSpecularDirect + sheenSpecularIndirect;
	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,gp=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,_p=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,vp=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,yp=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,xp=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Mp=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,Sp=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,bp=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,Be={alphahash_fragment:Wd,alphahash_pars_fragment:Xd,alphamap_fragment:qd,alphamap_pars_fragment:$d,alphatest_fragment:Yd,alphatest_pars_fragment:jd,aomap_fragment:Zd,aomap_pars_fragment:Kd,batching_pars_vertex:Jd,batching_vertex:Qd,begin_vertex:eu,beginnormal_vertex:tu,bsdfs:nu,iridescence_fragment:iu,bumpmap_pars_fragment:su,clipping_planes_fragment:ru,clipping_planes_pars_fragment:au,clipping_planes_pars_vertex:ou,clipping_planes_vertex:lu,color_fragment:cu,color_pars_fragment:hu,color_pars_vertex:du,color_vertex:uu,common:fu,cube_uv_reflection_fragment:pu,defaultnormal_vertex:mu,displacementmap_pars_vertex:gu,displacementmap_vertex:_u,emissivemap_fragment:vu,emissivemap_pars_fragment:yu,colorspace_fragment:xu,colorspace_pars_fragment:Mu,envmap_fragment:Su,envmap_common_pars_fragment:bu,envmap_pars_fragment:Eu,envmap_pars_vertex:wu,envmap_physical_pars_fragment:Nu,envmap_vertex:Tu,fog_vertex:Au,fog_pars_vertex:Ru,fog_fragment:Cu,fog_pars_fragment:Pu,gradientmap_pars_fragment:Lu,lightmap_pars_fragment:Du,lights_lambert_fragment:Iu,lights_lambert_pars_fragment:Uu,lights_pars_begin:Fu,lights_toon_fragment:ku,lights_toon_pars_fragment:Ou,lights_phong_fragment:Bu,lights_phong_pars_fragment:zu,lights_physical_fragment:Hu,lights_physical_pars_fragment:Vu,lights_fragment_begin:Gu,lights_fragment_maps:Wu,lights_fragment_end:Xu,logdepthbuf_fragment:qu,logdepthbuf_pars_fragment:$u,logdepthbuf_pars_vertex:Yu,logdepthbuf_vertex:ju,map_fragment:Zu,map_pars_fragment:Ku,map_particle_fragment:Ju,map_particle_pars_fragment:Qu,metalnessmap_fragment:ef,metalnessmap_pars_fragment:tf,morphinstance_vertex:nf,morphcolor_vertex:sf,morphnormal_vertex:rf,morphtarget_pars_vertex:af,morphtarget_vertex:of,normal_fragment_begin:lf,normal_fragment_maps:cf,normal_pars_fragment:hf,normal_pars_vertex:df,normal_vertex:uf,normalmap_pars_fragment:ff,clearcoat_normal_fragment_begin:pf,clearcoat_normal_fragment_maps:mf,clearcoat_pars_fragment:gf,iridescence_pars_fragment:_f,opaque_fragment:vf,packing:yf,premultiplied_alpha_fragment:xf,project_vertex:Mf,dithering_fragment:Sf,dithering_pars_fragment:bf,roughnessmap_fragment:Ef,roughnessmap_pars_fragment:wf,shadowmap_pars_fragment:Tf,shadowmap_pars_vertex:Af,shadowmap_vertex:Rf,shadowmask_pars_fragment:Cf,skinbase_vertex:Pf,skinning_pars_vertex:Lf,skinning_vertex:Df,skinnormal_vertex:If,specularmap_fragment:Uf,specularmap_pars_fragment:Ff,tonemapping_fragment:Nf,tonemapping_pars_fragment:kf,transmission_fragment:Of,transmission_pars_fragment:Bf,uv_pars_fragment:zf,uv_pars_vertex:Hf,uv_vertex:Vf,worldpos_vertex:Gf,background_vert:Wf,background_frag:Xf,backgroundCube_vert:qf,backgroundCube_frag:$f,cube_vert:Yf,cube_frag:jf,depth_vert:Zf,depth_frag:Kf,distanceRGBA_vert:Jf,distanceRGBA_frag:Qf,equirect_vert:ep,equirect_frag:tp,linedashed_vert:np,linedashed_frag:ip,meshbasic_vert:sp,meshbasic_frag:rp,meshlambert_vert:ap,meshlambert_frag:op,meshmatcap_vert:lp,meshmatcap_frag:cp,meshnormal_vert:hp,meshnormal_frag:dp,meshphong_vert:up,meshphong_frag:fp,meshphysical_vert:pp,meshphysical_frag:mp,meshtoon_vert:gp,meshtoon_frag:_p,points_vert:vp,points_frag:yp,shadow_vert:xp,shadow_frag:Mp,sprite_vert:Sp,sprite_frag:bp},ne={common:{diffuse:{value:new ke(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Ne},alphaMap:{value:null},alphaMapTransform:{value:new Ne},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Ne}},envmap:{envMap:{value:null},envMapRotation:{value:new Ne},flipEnvMap:{value:-1},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Ne}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Ne}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Ne},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Ne},normalScale:{value:new De(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Ne},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Ne}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Ne}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Ne}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new ke(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMap:{value:[]},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotShadowMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMap:{value:[]},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null}},points:{diffuse:{value:new ke(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Ne},alphaTest:{value:0},uvTransform:{value:new Ne}},sprite:{diffuse:{value:new ke(16777215)},opacity:{value:1},center:{value:new De(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Ne},alphaMap:{value:null},alphaMapTransform:{value:new Ne},alphaTest:{value:0}}},nn={basic:{uniforms:Pt([ne.common,ne.specularmap,ne.envmap,ne.aomap,ne.lightmap,ne.fog]),vertexShader:Be.meshbasic_vert,fragmentShader:Be.meshbasic_frag},lambert:{uniforms:Pt([ne.common,ne.specularmap,ne.envmap,ne.aomap,ne.lightmap,ne.emissivemap,ne.bumpmap,ne.normalmap,ne.displacementmap,ne.fog,ne.lights,{emissive:{value:new ke(0)}}]),vertexShader:Be.meshlambert_vert,fragmentShader:Be.meshlambert_frag},phong:{uniforms:Pt([ne.common,ne.specularmap,ne.envmap,ne.aomap,ne.lightmap,ne.emissivemap,ne.bumpmap,ne.normalmap,ne.displacementmap,ne.fog,ne.lights,{emissive:{value:new ke(0)},specular:{value:new ke(1118481)},shininess:{value:30}}]),vertexShader:Be.meshphong_vert,fragmentShader:Be.meshphong_frag},standard:{uniforms:Pt([ne.common,ne.envmap,ne.aomap,ne.lightmap,ne.emissivemap,ne.bumpmap,ne.normalmap,ne.displacementmap,ne.roughnessmap,ne.metalnessmap,ne.fog,ne.lights,{emissive:{value:new ke(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:Be.meshphysical_vert,fragmentShader:Be.meshphysical_frag},toon:{uniforms:Pt([ne.common,ne.aomap,ne.lightmap,ne.emissivemap,ne.bumpmap,ne.normalmap,ne.displacementmap,ne.gradientmap,ne.fog,ne.lights,{emissive:{value:new ke(0)}}]),vertexShader:Be.meshtoon_vert,fragmentShader:Be.meshtoon_frag},matcap:{uniforms:Pt([ne.common,ne.bumpmap,ne.normalmap,ne.displacementmap,ne.fog,{matcap:{value:null}}]),vertexShader:Be.meshmatcap_vert,fragmentShader:Be.meshmatcap_frag},points:{uniforms:Pt([ne.points,ne.fog]),vertexShader:Be.points_vert,fragmentShader:Be.points_frag},dashed:{uniforms:Pt([ne.common,ne.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:Be.linedashed_vert,fragmentShader:Be.linedashed_frag},depth:{uniforms:Pt([ne.common,ne.displacementmap]),vertexShader:Be.depth_vert,fragmentShader:Be.depth_frag},normal:{uniforms:Pt([ne.common,ne.bumpmap,ne.normalmap,ne.displacementmap,{opacity:{value:1}}]),vertexShader:Be.meshnormal_vert,fragmentShader:Be.meshnormal_frag},sprite:{uniforms:Pt([ne.sprite,ne.fog]),vertexShader:Be.sprite_vert,fragmentShader:Be.sprite_frag},background:{uniforms:{uvTransform:{value:new Ne},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:Be.background_vert,fragmentShader:Be.background_frag},backgroundCube:{uniforms:{envMap:{value:null},flipEnvMap:{value:-1},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Ne}},vertexShader:Be.backgroundCube_vert,fragmentShader:Be.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:Be.cube_vert,fragmentShader:Be.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:Be.equirect_vert,fragmentShader:Be.equirect_frag},distanceRGBA:{uniforms:Pt([ne.common,ne.displacementmap,{referencePosition:{value:new I},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:Be.distanceRGBA_vert,fragmentShader:Be.distanceRGBA_frag},shadow:{uniforms:Pt([ne.lights,ne.fog,{color:{value:new ke(0)},opacity:{value:1}}]),vertexShader:Be.shadow_vert,fragmentShader:Be.shadow_frag}};nn.physical={uniforms:Pt([nn.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Ne},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Ne},clearcoatNormalScale:{value:new De(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Ne},dispersion:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Ne},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Ne},sheen:{value:0},sheenColor:{value:new ke(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Ne},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Ne},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Ne},transmissionSamplerSize:{value:new De},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Ne},attenuationDistance:{value:0},attenuationColor:{value:new ke(0)},specularColor:{value:new ke(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Ne},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Ne},anisotropyVector:{value:new De},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Ne}}]),vertexShader:Be.meshphysical_vert,fragmentShader:Be.meshphysical_frag};const Is={r:0,b:0,g:0},Vn=new en,Ep=new at;function wp(s,e,t,n,i,r,a){const o=new ke(0);let l=r===!0?0:1,c,h,d=null,u=0,m=null;function _(y){let x=y.isScene===!0?y.background:null;return x&&x.isTexture&&(x=(y.backgroundBlurriness>0?t:e).get(x)),x}function v(y){let x=!1;const T=_(y);T===null?f(o,l):T&&T.isColor&&(f(T,1),x=!0);const w=s.xr.getEnvironmentBlendMode();w==="additive"?n.buffers.color.setClear(0,0,0,1,a):w==="alpha-blend"&&n.buffers.color.setClear(0,0,0,0,a),(s.autoClear||x)&&(n.buffers.depth.setTest(!0),n.buffers.depth.setMask(!0),n.buffers.color.setMask(!0),s.clear(s.autoClearColor,s.autoClearDepth,s.autoClearStencil))}function p(y,x){const T=_(x);T&&(T.isCubeTexture||T.mapping===tr)?(h===void 0&&(h=new we(new pt(1,1,1),new In({name:"BackgroundCubeMaterial",uniforms:Ii(nn.backgroundCube.uniforms),vertexShader:nn.backgroundCube.vertexShader,fragmentShader:nn.backgroundCube.fragmentShader,side:At,depthTest:!1,depthWrite:!1,fog:!1})),h.geometry.deleteAttribute("normal"),h.geometry.deleteAttribute("uv"),h.onBeforeRender=function(w,A,C){this.matrixWorld.copyPosition(C.matrixWorld)},Object.defineProperty(h.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),i.update(h)),Vn.copy(x.backgroundRotation),Vn.x*=-1,Vn.y*=-1,Vn.z*=-1,T.isCubeTexture&&T.isRenderTargetTexture===!1&&(Vn.y*=-1,Vn.z*=-1),h.material.uniforms.envMap.value=T,h.material.uniforms.flipEnvMap.value=T.isCubeTexture&&T.isRenderTargetTexture===!1?-1:1,h.material.uniforms.backgroundBlurriness.value=x.backgroundBlurriness,h.material.uniforms.backgroundIntensity.value=x.backgroundIntensity,h.material.uniforms.backgroundRotation.value.setFromMatrix4(Ep.makeRotationFromEuler(Vn)),h.material.toneMapped=Ye.getTransfer(T.colorSpace)!==et,(d!==T||u!==T.version||m!==s.toneMapping)&&(h.material.needsUpdate=!0,d=T,u=T.version,m=s.toneMapping),h.layers.enableAll(),y.unshift(h,h.geometry,h.material,0,0,null)):T&&T.isTexture&&(c===void 0&&(c=new we(new ni(2,2),new In({name:"BackgroundMaterial",uniforms:Ii(nn.background.uniforms),vertexShader:nn.background.vertexShader,fragmentShader:nn.background.fragmentShader,side:Dn,depthTest:!1,depthWrite:!1,fog:!1})),c.geometry.deleteAttribute("normal"),Object.defineProperty(c.material,"map",{get:function(){return this.uniforms.t2D.value}}),i.update(c)),c.material.uniforms.t2D.value=T,c.material.uniforms.backgroundIntensity.value=x.backgroundIntensity,c.material.toneMapped=Ye.getTransfer(T.colorSpace)!==et,T.matrixAutoUpdate===!0&&T.updateMatrix(),c.material.uniforms.uvTransform.value.copy(T.matrix),(d!==T||u!==T.version||m!==s.toneMapping)&&(c.material.needsUpdate=!0,d=T,u=T.version,m=s.toneMapping),c.layers.enableAll(),y.unshift(c,c.geometry,c.material,0,0,null))}function f(y,x){y.getRGB(Is,Sc(s)),n.buffers.color.setClear(Is.r,Is.g,Is.b,x,a)}function g(){h!==void 0&&(h.geometry.dispose(),h.material.dispose()),c!==void 0&&(c.geometry.dispose(),c.material.dispose())}return{getClearColor:function(){return o},setClearColor:function(y,x=1){o.set(y),l=x,f(o,l)},getClearAlpha:function(){return l},setClearAlpha:function(y){l=y,f(o,l)},render:v,addToRenderList:p,dispose:g}}function Tp(s,e){const t=s.getParameter(s.MAX_VERTEX_ATTRIBS),n={},i=u(null);let r=i,a=!1;function o(M,P,B,z,X){let Y=!1;const W=d(z,B,P);r!==W&&(r=W,c(r.object)),Y=m(M,z,B,X),Y&&_(M,z,B,X),X!==null&&e.update(X,s.ELEMENT_ARRAY_BUFFER),(Y||a)&&(a=!1,x(M,P,B,z),X!==null&&s.bindBuffer(s.ELEMENT_ARRAY_BUFFER,e.get(X).buffer))}function l(){return s.createVertexArray()}function c(M){return s.bindVertexArray(M)}function h(M){return s.deleteVertexArray(M)}function d(M,P,B){const z=B.wireframe===!0;let X=n[M.id];X===void 0&&(X={},n[M.id]=X);let Y=X[P.id];Y===void 0&&(Y={},X[P.id]=Y);let W=Y[z];return W===void 0&&(W=u(l()),Y[z]=W),W}function u(M){const P=[],B=[],z=[];for(let X=0;X<t;X++)P[X]=0,B[X]=0,z[X]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:P,enabledAttributes:B,attributeDivisors:z,object:M,attributes:{},index:null}}function m(M,P,B,z){const X=r.attributes,Y=P.attributes;let W=0;const Z=B.getAttributes();for(const V in Z)if(Z[V].location>=0){const ue=X[V];let be=Y[V];if(be===void 0&&(V==="instanceMatrix"&&M.instanceMatrix&&(be=M.instanceMatrix),V==="instanceColor"&&M.instanceColor&&(be=M.instanceColor)),ue===void 0||ue.attribute!==be||be&&ue.data!==be.data)return!0;W++}return r.attributesNum!==W||r.index!==z}function _(M,P,B,z){const X={},Y=P.attributes;let W=0;const Z=B.getAttributes();for(const V in Z)if(Z[V].location>=0){let ue=Y[V];ue===void 0&&(V==="instanceMatrix"&&M.instanceMatrix&&(ue=M.instanceMatrix),V==="instanceColor"&&M.instanceColor&&(ue=M.instanceColor));const be={};be.attribute=ue,ue&&ue.data&&(be.data=ue.data),X[V]=be,W++}r.attributes=X,r.attributesNum=W,r.index=z}function v(){const M=r.newAttributes;for(let P=0,B=M.length;P<B;P++)M[P]=0}function p(M){f(M,0)}function f(M,P){const B=r.newAttributes,z=r.enabledAttributes,X=r.attributeDivisors;B[M]=1,z[M]===0&&(s.enableVertexAttribArray(M),z[M]=1),X[M]!==P&&(s.vertexAttribDivisor(M,P),X[M]=P)}function g(){const M=r.newAttributes,P=r.enabledAttributes;for(let B=0,z=P.length;B<z;B++)P[B]!==M[B]&&(s.disableVertexAttribArray(B),P[B]=0)}function y(M,P,B,z,X,Y,W){W===!0?s.vertexAttribIPointer(M,P,B,X,Y):s.vertexAttribPointer(M,P,B,z,X,Y)}function x(M,P,B,z){v();const X=z.attributes,Y=B.getAttributes(),W=P.defaultAttributeValues;for(const Z in Y){const V=Y[Z];if(V.location>=0){let te=X[Z];if(te===void 0&&(Z==="instanceMatrix"&&M.instanceMatrix&&(te=M.instanceMatrix),Z==="instanceColor"&&M.instanceColor&&(te=M.instanceColor)),te!==void 0){const ue=te.normalized,be=te.itemSize,Ue=e.get(te);if(Ue===void 0)continue;const je=Ue.buffer,q=Ue.type,ee=Ue.bytesPerElement,ye=q===s.INT||q===s.UNSIGNED_INT||te.gpuType===$a;if(te.isInterleavedBufferAttribute){const ie=te.data,le=ie.stride,Ae=te.offset;if(ie.isInstancedInterleavedBuffer){for(let ze=0;ze<V.locationSize;ze++)f(V.location+ze,ie.meshPerAttribute);M.isInstancedMesh!==!0&&z._maxInstanceCount===void 0&&(z._maxInstanceCount=ie.meshPerAttribute*ie.count)}else for(let ze=0;ze<V.locationSize;ze++)p(V.location+ze);s.bindBuffer(s.ARRAY_BUFFER,je);for(let ze=0;ze<V.locationSize;ze++)y(V.location+ze,be/V.locationSize,q,ue,le*ee,(Ae+be/V.locationSize*ze)*ee,ye)}else{if(te.isInstancedBufferAttribute){for(let ie=0;ie<V.locationSize;ie++)f(V.location+ie,te.meshPerAttribute);M.isInstancedMesh!==!0&&z._maxInstanceCount===void 0&&(z._maxInstanceCount=te.meshPerAttribute*te.count)}else for(let ie=0;ie<V.locationSize;ie++)p(V.location+ie);s.bindBuffer(s.ARRAY_BUFFER,je);for(let ie=0;ie<V.locationSize;ie++)y(V.location+ie,be/V.locationSize,q,ue,be*ee,be/V.locationSize*ie*ee,ye)}}else if(W!==void 0){const ue=W[Z];if(ue!==void 0)switch(ue.length){case 2:s.vertexAttrib2fv(V.location,ue);break;case 3:s.vertexAttrib3fv(V.location,ue);break;case 4:s.vertexAttrib4fv(V.location,ue);break;default:s.vertexAttrib1fv(V.location,ue)}}}}g()}function T(){C();for(const M in n){const P=n[M];for(const B in P){const z=P[B];for(const X in z)h(z[X].object),delete z[X];delete P[B]}delete n[M]}}function w(M){if(n[M.id]===void 0)return;const P=n[M.id];for(const B in P){const z=P[B];for(const X in z)h(z[X].object),delete z[X];delete P[B]}delete n[M.id]}function A(M){for(const P in n){const B=n[P];if(B[M.id]===void 0)continue;const z=B[M.id];for(const X in z)h(z[X].object),delete z[X];delete B[M.id]}}function C(){E(),a=!0,r!==i&&(r=i,c(r.object))}function E(){i.geometry=null,i.program=null,i.wireframe=!1}return{setup:o,reset:C,resetDefaultState:E,dispose:T,releaseStatesOfGeometry:w,releaseStatesOfProgram:A,initAttributes:v,enableAttribute:p,disableUnusedAttributes:g}}function Ap(s,e,t){let n;function i(c){n=c}function r(c,h){s.drawArrays(n,c,h),t.update(h,n,1)}function a(c,h,d){d!==0&&(s.drawArraysInstanced(n,c,h,d),t.update(h,n,d))}function o(c,h,d){if(d===0)return;e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(n,c,0,h,0,d);let m=0;for(let _=0;_<d;_++)m+=h[_];t.update(m,n,1)}function l(c,h,d,u){if(d===0)return;const m=e.get("WEBGL_multi_draw");if(m===null)for(let _=0;_<c.length;_++)a(c[_],h[_],u[_]);else{m.multiDrawArraysInstancedWEBGL(n,c,0,h,0,u,0,d);let _=0;for(let v=0;v<d;v++)_+=h[v]*u[v];t.update(_,n,1)}}this.setMode=i,this.render=r,this.renderInstances=a,this.renderMultiDraw=o,this.renderMultiDrawInstances=l}function Rp(s,e,t,n){let i;function r(){if(i!==void 0)return i;if(e.has("EXT_texture_filter_anisotropic")===!0){const A=e.get("EXT_texture_filter_anisotropic");i=s.getParameter(A.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else i=0;return i}function a(A){return!(A!==Kt&&n.convert(A)!==s.getParameter(s.IMPLEMENTATION_COLOR_READ_FORMAT))}function o(A){const C=A===es&&(e.has("EXT_color_buffer_half_float")||e.has("EXT_color_buffer_float"));return!(A!==vn&&n.convert(A)!==s.getParameter(s.IMPLEMENTATION_COLOR_READ_TYPE)&&A!==pn&&!C)}function l(A){if(A==="highp"){if(s.getShaderPrecisionFormat(s.VERTEX_SHADER,s.HIGH_FLOAT).precision>0&&s.getShaderPrecisionFormat(s.FRAGMENT_SHADER,s.HIGH_FLOAT).precision>0)return"highp";A="mediump"}return A==="mediump"&&s.getShaderPrecisionFormat(s.VERTEX_SHADER,s.MEDIUM_FLOAT).precision>0&&s.getShaderPrecisionFormat(s.FRAGMENT_SHADER,s.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=t.precision!==void 0?t.precision:"highp";const h=l(c);h!==c&&(console.warn("THREE.WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);const d=t.logarithmicDepthBuffer===!0,u=t.reverseDepthBuffer===!0&&e.has("EXT_clip_control"),m=s.getParameter(s.MAX_TEXTURE_IMAGE_UNITS),_=s.getParameter(s.MAX_VERTEX_TEXTURE_IMAGE_UNITS),v=s.getParameter(s.MAX_TEXTURE_SIZE),p=s.getParameter(s.MAX_CUBE_MAP_TEXTURE_SIZE),f=s.getParameter(s.MAX_VERTEX_ATTRIBS),g=s.getParameter(s.MAX_VERTEX_UNIFORM_VECTORS),y=s.getParameter(s.MAX_VARYING_VECTORS),x=s.getParameter(s.MAX_FRAGMENT_UNIFORM_VECTORS),T=_>0,w=s.getParameter(s.MAX_SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:a,textureTypeReadable:o,precision:c,logarithmicDepthBuffer:d,reverseDepthBuffer:u,maxTextures:m,maxVertexTextures:_,maxTextureSize:v,maxCubemapSize:p,maxAttributes:f,maxVertexUniforms:g,maxVaryings:y,maxFragmentUniforms:x,vertexTextures:T,maxSamples:w}}function Cp(s){const e=this;let t=null,n=0,i=!1,r=!1;const a=new qn,o=new Ne,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(d,u){const m=d.length!==0||u||n!==0||i;return i=u,n=d.length,m},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(d,u){t=h(d,u,0)},this.setState=function(d,u,m){const _=d.clippingPlanes,v=d.clipIntersection,p=d.clipShadows,f=s.get(d);if(!i||_===null||_.length===0||r&&!p)r?h(null):c();else{const g=r?0:n,y=g*4;let x=f.clippingState||null;l.value=x,x=h(_,u,y,m);for(let T=0;T!==y;++T)x[T]=t[T];f.clippingState=x,this.numIntersection=v?this.numPlanes:0,this.numPlanes+=g}};function c(){l.value!==t&&(l.value=t,l.needsUpdate=n>0),e.numPlanes=n,e.numIntersection=0}function h(d,u,m,_){const v=d!==null?d.length:0;let p=null;if(v!==0){if(p=l.value,_!==!0||p===null){const f=m+v*4,g=u.matrixWorldInverse;o.getNormalMatrix(g),(p===null||p.length<f)&&(p=new Float32Array(f));for(let y=0,x=m;y!==v;++y,x+=4)a.copy(d[y]).applyMatrix4(g,o),a.normal.toArray(p,x),p[x+3]=a.constant}l.value=p,l.needsUpdate=!0}return e.numPlanes=v,e.numIntersection=0,p}}function Pp(s){let e=new WeakMap;function t(a,o){return o===ia?a.mapping=Ri:o===sa&&(a.mapping=Ci),a}function n(a){if(a&&a.isTexture){const o=a.mapping;if(o===ia||o===sa)if(e.has(a)){const l=e.get(a).texture;return t(l,a.mapping)}else{const l=a.image;if(l&&l.height>0){const c=new wd(l.height);return c.fromEquirectangularTexture(s,a),e.set(a,c),a.addEventListener("dispose",i),t(c.texture,a.mapping)}else return null}}return a}function i(a){const o=a.target;o.removeEventListener("dispose",i);const l=e.get(o);l!==void 0&&(e.delete(o),l.dispose())}function r(){e=new WeakMap}return{get:n,dispose:r}}const bi=4,cl=[.125,.215,.35,.446,.526,.582],jn=20,Or=new Rc,hl=new ke;let Br=null,zr=0,Hr=0,Vr=!1;const $n=(1+Math.sqrt(5))/2,Mi=1/$n,dl=[new I(-$n,Mi,0),new I($n,Mi,0),new I(-Mi,0,$n),new I(Mi,0,$n),new I(0,$n,-Mi),new I(0,$n,Mi),new I(-1,1,-1),new I(1,1,-1),new I(-1,1,1),new I(1,1,1)];class ul{constructor(e){this._renderer=e,this._pingPongRenderTarget=null,this._lodMax=0,this._cubeSize=0,this._lodPlanes=[],this._sizeLods=[],this._sigmas=[],this._blurMaterial=null,this._cubemapMaterial=null,this._equirectMaterial=null,this._compileMaterial(this._blurMaterial)}fromScene(e,t=0,n=.1,i=100){Br=this._renderer.getRenderTarget(),zr=this._renderer.getActiveCubeFace(),Hr=this._renderer.getActiveMipmapLevel(),Vr=this._renderer.xr.enabled,this._renderer.xr.enabled=!1,this._setSize(256);const r=this._allocateTargets();return r.depthBuffer=!0,this._sceneToCubeUV(e,n,i,r),t>0&&this._blur(r,0,0,t),this._applyPMREM(r),this._cleanup(r),r}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=ml(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=pl(),this._compileMaterial(this._equirectMaterial))}dispose(){this._dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose()}_setSize(e){this._lodMax=Math.floor(Math.log2(e)),this._cubeSize=Math.pow(2,this._lodMax)}_dispose(){this._blurMaterial!==null&&this._blurMaterial.dispose(),this._pingPongRenderTarget!==null&&this._pingPongRenderTarget.dispose();for(let e=0;e<this._lodPlanes.length;e++)this._lodPlanes[e].dispose()}_cleanup(e){this._renderer.setRenderTarget(Br,zr,Hr),this._renderer.xr.enabled=Vr,e.scissorTest=!1,Us(e,0,0,e.width,e.height)}_fromTexture(e,t){e.mapping===Ri||e.mapping===Ci?this._setSize(e.image.length===0?16:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4),Br=this._renderer.getRenderTarget(),zr=this._renderer.getActiveCubeFace(),Hr=this._renderer.getActiveMipmapLevel(),Vr=this._renderer.xr.enabled,this._renderer.xr.enabled=!1;const n=t||this._allocateTargets();return this._textureToCubeUV(e,n),this._applyPMREM(n),this._cleanup(n),n}_allocateTargets(){const e=3*Math.max(this._cubeSize,112),t=4*this._cubeSize,n={magFilter:rn,minFilter:rn,generateMipmaps:!1,type:es,format:Kt,colorSpace:Di,depthBuffer:!1},i=fl(e,t,n);if(this._pingPongRenderTarget===null||this._pingPongRenderTarget.width!==e||this._pingPongRenderTarget.height!==t){this._pingPongRenderTarget!==null&&this._dispose(),this._pingPongRenderTarget=fl(e,t,n);const{_lodMax:r}=this;({sizeLods:this._sizeLods,lodPlanes:this._lodPlanes,sigmas:this._sigmas}=Lp(r)),this._blurMaterial=Dp(r,e,t)}return i}_compileMaterial(e){const t=new we(this._lodPlanes[0],e);this._renderer.compile(t,Or)}_sceneToCubeUV(e,t,n,i){const o=new Vt(90,1,t,n),l=[1,-1,1,1,1,1],c=[1,1,1,-1,-1,-1],h=this._renderer,d=h.autoClear,u=h.toneMapping;h.getClearColor(hl),h.toneMapping=Cn,h.autoClear=!1;const m=new Wt({name:"PMREM.Background",side:At,depthWrite:!1,depthTest:!1}),_=new we(new pt,m);let v=!1;const p=e.background;p?p.isColor&&(m.color.copy(p),e.background=null,v=!0):(m.color.copy(hl),v=!0);for(let f=0;f<6;f++){const g=f%3;g===0?(o.up.set(0,l[f],0),o.lookAt(c[f],0,0)):g===1?(o.up.set(0,0,l[f]),o.lookAt(0,c[f],0)):(o.up.set(0,l[f],0),o.lookAt(0,0,c[f]));const y=this._cubeSize;Us(i,g*y,f>2?y:0,y,y),h.setRenderTarget(i),v&&h.render(_,o),h.render(e,o)}_.geometry.dispose(),_.material.dispose(),h.toneMapping=u,h.autoClear=d,e.background=p}_textureToCubeUV(e,t){const n=this._renderer,i=e.mapping===Ri||e.mapping===Ci;i?(this._cubemapMaterial===null&&(this._cubemapMaterial=ml()),this._cubemapMaterial.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):this._equirectMaterial===null&&(this._equirectMaterial=pl());const r=i?this._cubemapMaterial:this._equirectMaterial,a=new we(this._lodPlanes[0],r),o=r.uniforms;o.envMap.value=e;const l=this._cubeSize;Us(t,0,0,3*l,2*l),n.setRenderTarget(t),n.render(a,Or)}_applyPMREM(e){const t=this._renderer,n=t.autoClear;t.autoClear=!1;const i=this._lodPlanes.length;for(let r=1;r<i;r++){const a=Math.sqrt(this._sigmas[r]*this._sigmas[r]-this._sigmas[r-1]*this._sigmas[r-1]),o=dl[(i-r-1)%dl.length];this._blur(e,r-1,r,a,o)}t.autoClear=n}_blur(e,t,n,i,r){const a=this._pingPongRenderTarget;this._halfBlur(e,a,t,n,i,"latitudinal",r),this._halfBlur(a,e,n,n,i,"longitudinal",r)}_halfBlur(e,t,n,i,r,a,o){const l=this._renderer,c=this._blurMaterial;a!=="latitudinal"&&a!=="longitudinal"&&console.error("blur direction must be either latitudinal or longitudinal!");const h=3,d=new we(this._lodPlanes[i],c),u=c.uniforms,m=this._sizeLods[n]-1,_=isFinite(r)?Math.PI/(2*m):2*Math.PI/(2*jn-1),v=r/_,p=isFinite(r)?1+Math.floor(h*v):jn;p>jn&&console.warn(`sigmaRadians, ${r}, is too large and will clip, as it requested ${p} samples when the maximum is set to ${jn}`);const f=[];let g=0;for(let A=0;A<jn;++A){const C=A/v,E=Math.exp(-C*C/2);f.push(E),A===0?g+=E:A<p&&(g+=2*E)}for(let A=0;A<f.length;A++)f[A]=f[A]/g;u.envMap.value=e.texture,u.samples.value=p,u.weights.value=f,u.latitudinal.value=a==="latitudinal",o&&(u.poleAxis.value=o);const{_lodMax:y}=this;u.dTheta.value=_,u.mipInt.value=y-n;const x=this._sizeLods[i],T=3*x*(i>y-bi?i-y+bi:0),w=4*(this._cubeSize-x);Us(t,T,w,3*x,2*x),l.setRenderTarget(t),l.render(d,Or)}}function Lp(s){const e=[],t=[],n=[];let i=s;const r=s-bi+1+cl.length;for(let a=0;a<r;a++){const o=Math.pow(2,i);t.push(o);let l=1/o;a>s-bi?l=cl[a-s+bi-1]:a===0&&(l=0),n.push(l);const c=1/(o-2),h=-c,d=1+c,u=[h,h,d,h,d,d,h,h,d,d,h,d],m=6,_=6,v=3,p=2,f=1,g=new Float32Array(v*_*m),y=new Float32Array(p*_*m),x=new Float32Array(f*_*m);for(let w=0;w<m;w++){const A=w%3*2/3-1,C=w>2?0:-1,E=[A,C,0,A+2/3,C,0,A+2/3,C+1,0,A,C,0,A+2/3,C+1,0,A,C+1,0];g.set(E,v*_*w),y.set(u,p*_*w);const M=[w,w,w,w,w,w];x.set(M,f*_*w)}const T=new bt;T.setAttribute("position",new Qt(g,v)),T.setAttribute("uv",new Qt(y,p)),T.setAttribute("faceIndex",new Qt(x,f)),e.push(T),i>bi&&i--}return{lodPlanes:e,sizeLods:t,sigmas:n}}function fl(s,e,t){const n=new ti(s,e,t);return n.texture.mapping=tr,n.texture.name="PMREM.cubeUv",n.scissorTest=!0,n}function Us(s,e,t,n,i){s.viewport.set(e,t,n,i),s.scissor.set(e,t,n,i)}function Dp(s,e,t){const n=new Float32Array(jn),i=new I(0,1,0);return new In({name:"SphericalGaussianBlur",defines:{n:jn,CUBEUV_TEXEL_WIDTH:1/e,CUBEUV_TEXEL_HEIGHT:1/t,CUBEUV_MAX_MIP:`${s}.0`},uniforms:{envMap:{value:null},samples:{value:1},weights:{value:n},latitudinal:{value:!1},dTheta:{value:0},mipInt:{value:0},poleAxis:{value:i}},vertexShader:lo(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform int samples;
			uniform float weights[ n ];
			uniform bool latitudinal;
			uniform float dTheta;
			uniform float mipInt;
			uniform vec3 poleAxis;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			vec3 getSample( float theta, vec3 axis ) {

				float cosTheta = cos( theta );
				// Rodrigues' axis-angle rotation
				vec3 sampleDirection = vOutputDirection * cosTheta
					+ cross( axis, vOutputDirection ) * sin( theta )
					+ axis * dot( axis, vOutputDirection ) * ( 1.0 - cosTheta );

				return bilinearCubeUV( envMap, sampleDirection, mipInt );

			}

			void main() {

				vec3 axis = latitudinal ? poleAxis : cross( poleAxis, vOutputDirection );

				if ( all( equal( axis, vec3( 0.0 ) ) ) ) {

					axis = vec3( vOutputDirection.z, 0.0, - vOutputDirection.x );

				}

				axis = normalize( axis );

				gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
				gl_FragColor.rgb += weights[ 0 ] * getSample( 0.0, axis );

				for ( int i = 1; i < n; i++ ) {

					if ( i >= samples ) {

						break;

					}

					float theta = dTheta * float( i );
					gl_FragColor.rgb += weights[ i ] * getSample( -1.0 * theta, axis );
					gl_FragColor.rgb += weights[ i ] * getSample( theta, axis );

				}

			}
		`,blending:Rn,depthTest:!1,depthWrite:!1})}function pl(){return new In({name:"EquirectangularToCubeUV",uniforms:{envMap:{value:null}},vertexShader:lo(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;

			#include <common>

			void main() {

				vec3 outputDirection = normalize( vOutputDirection );
				vec2 uv = equirectUv( outputDirection );

				gl_FragColor = vec4( texture2D ( envMap, uv ).rgb, 1.0 );

			}
		`,blending:Rn,depthTest:!1,depthWrite:!1})}function ml(){return new In({name:"CubemapToCubeUV",uniforms:{envMap:{value:null},flipEnvMap:{value:-1}},vertexShader:lo(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`,blending:Rn,depthTest:!1,depthWrite:!1})}function lo(){return`

		precision mediump float;
		precision mediump int;

		attribute float faceIndex;

		varying vec3 vOutputDirection;

		// RH coordinate system; PMREM face-indexing convention
		vec3 getDirection( vec2 uv, float face ) {

			uv = 2.0 * uv - 1.0;

			vec3 direction = vec3( uv, 1.0 );

			if ( face == 0.0 ) {

				direction = direction.zyx; // ( 1, v, u ) pos x

			} else if ( face == 1.0 ) {

				direction = direction.xzy;
				direction.xz *= -1.0; // ( -u, 1, -v ) pos y

			} else if ( face == 2.0 ) {

				direction.x *= -1.0; // ( -u, v, 1 ) pos z

			} else if ( face == 3.0 ) {

				direction = direction.zyx;
				direction.xz *= -1.0; // ( -1, v, -u ) neg x

			} else if ( face == 4.0 ) {

				direction = direction.xzy;
				direction.xy *= -1.0; // ( -u, -1, v ) neg y

			} else if ( face == 5.0 ) {

				direction.z *= -1.0; // ( u, v, -1 ) neg z

			}

			return direction;

		}

		void main() {

			vOutputDirection = getDirection( uv, faceIndex );
			gl_Position = vec4( position, 1.0 );

		}
	`}function Ip(s){let e=new WeakMap,t=null;function n(o){if(o&&o.isTexture){const l=o.mapping,c=l===ia||l===sa,h=l===Ri||l===Ci;if(c||h){let d=e.get(o);const u=d!==void 0?d.texture.pmremVersion:0;if(o.isRenderTargetTexture&&o.pmremVersion!==u)return t===null&&(t=new ul(s)),d=c?t.fromEquirectangular(o,d):t.fromCubemap(o,d),d.texture.pmremVersion=o.pmremVersion,e.set(o,d),d.texture;if(d!==void 0)return d.texture;{const m=o.image;return c&&m&&m.height>0||h&&m&&i(m)?(t===null&&(t=new ul(s)),d=c?t.fromEquirectangular(o):t.fromCubemap(o),d.texture.pmremVersion=o.pmremVersion,e.set(o,d),o.addEventListener("dispose",r),d.texture):null}}}return o}function i(o){let l=0;const c=6;for(let h=0;h<c;h++)o[h]!==void 0&&l++;return l===c}function r(o){const l=o.target;l.removeEventListener("dispose",r);const c=e.get(l);c!==void 0&&(e.delete(l),c.dispose())}function a(){e=new WeakMap,t!==null&&(t.dispose(),t=null)}return{get:n,dispose:a}}function Up(s){const e={};function t(n){if(e[n]!==void 0)return e[n];let i;switch(n){case"WEBGL_depth_texture":i=s.getExtension("WEBGL_depth_texture")||s.getExtension("MOZ_WEBGL_depth_texture")||s.getExtension("WEBKIT_WEBGL_depth_texture");break;case"EXT_texture_filter_anisotropic":i=s.getExtension("EXT_texture_filter_anisotropic")||s.getExtension("MOZ_EXT_texture_filter_anisotropic")||s.getExtension("WEBKIT_EXT_texture_filter_anisotropic");break;case"WEBGL_compressed_texture_s3tc":i=s.getExtension("WEBGL_compressed_texture_s3tc")||s.getExtension("MOZ_WEBGL_compressed_texture_s3tc")||s.getExtension("WEBKIT_WEBGL_compressed_texture_s3tc");break;case"WEBGL_compressed_texture_pvrtc":i=s.getExtension("WEBGL_compressed_texture_pvrtc")||s.getExtension("WEBKIT_WEBGL_compressed_texture_pvrtc");break;default:i=s.getExtension(n)}return e[n]=i,i}return{has:function(n){return t(n)!==null},init:function(){t("EXT_color_buffer_float"),t("WEBGL_clip_cull_distance"),t("OES_texture_float_linear"),t("EXT_color_buffer_half_float"),t("WEBGL_multisampled_render_to_texture"),t("WEBGL_render_shared_exponent")},get:function(n){const i=t(n);return i===null&&Si("THREE.WebGLRenderer: "+n+" extension not supported."),i}}}function Fp(s,e,t,n){const i={},r=new WeakMap;function a(d){const u=d.target;u.index!==null&&e.remove(u.index);for(const _ in u.attributes)e.remove(u.attributes[_]);u.removeEventListener("dispose",a),delete i[u.id];const m=r.get(u);m&&(e.remove(m),r.delete(u)),n.releaseStatesOfGeometry(u),u.isInstancedBufferGeometry===!0&&delete u._maxInstanceCount,t.memory.geometries--}function o(d,u){return i[u.id]===!0||(u.addEventListener("dispose",a),i[u.id]=!0,t.memory.geometries++),u}function l(d){const u=d.attributes;for(const m in u)e.update(u[m],s.ARRAY_BUFFER)}function c(d){const u=[],m=d.index,_=d.attributes.position;let v=0;if(m!==null){const g=m.array;v=m.version;for(let y=0,x=g.length;y<x;y+=3){const T=g[y+0],w=g[y+1],A=g[y+2];u.push(T,w,w,A,A,T)}}else if(_!==void 0){const g=_.array;v=_.version;for(let y=0,x=g.length/3-1;y<x;y+=3){const T=y+0,w=y+1,A=y+2;u.push(T,w,w,A,A,T)}}else return;const p=new(mc(u)?Mc:xc)(u,1);p.version=v;const f=r.get(d);f&&e.remove(f),r.set(d,p)}function h(d){const u=r.get(d);if(u){const m=d.index;m!==null&&u.version<m.version&&c(d)}else c(d);return r.get(d)}return{get:o,update:l,getWireframeAttribute:h}}function Np(s,e,t){let n;function i(u){n=u}let r,a;function o(u){r=u.type,a=u.bytesPerElement}function l(u,m){s.drawElements(n,m,r,u*a),t.update(m,n,1)}function c(u,m,_){_!==0&&(s.drawElementsInstanced(n,m,r,u*a,_),t.update(m,n,_))}function h(u,m,_){if(_===0)return;e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(n,m,0,r,u,0,_);let p=0;for(let f=0;f<_;f++)p+=m[f];t.update(p,n,1)}function d(u,m,_,v){if(_===0)return;const p=e.get("WEBGL_multi_draw");if(p===null)for(let f=0;f<u.length;f++)c(u[f]/a,m[f],v[f]);else{p.multiDrawElementsInstancedWEBGL(n,m,0,r,u,0,v,0,_);let f=0;for(let g=0;g<_;g++)f+=m[g]*v[g];t.update(f,n,1)}}this.setMode=i,this.setIndex=o,this.render=l,this.renderInstances=c,this.renderMultiDraw=h,this.renderMultiDrawInstances=d}function kp(s){const e={geometries:0,textures:0},t={frame:0,calls:0,triangles:0,points:0,lines:0};function n(r,a,o){switch(t.calls++,a){case s.TRIANGLES:t.triangles+=o*(r/3);break;case s.LINES:t.lines+=o*(r/2);break;case s.LINE_STRIP:t.lines+=o*(r-1);break;case s.LINE_LOOP:t.lines+=o*r;break;case s.POINTS:t.points+=o*r;break;default:console.error("THREE.WebGLInfo: Unknown draw mode:",a);break}}function i(){t.calls=0,t.triangles=0,t.points=0,t.lines=0}return{memory:e,render:t,programs:null,autoReset:!0,reset:i,update:n}}function Op(s,e,t){const n=new WeakMap,i=new dt;function r(a,o,l){const c=a.morphTargetInfluences,h=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,d=h!==void 0?h.length:0;let u=n.get(o);if(u===void 0||u.count!==d){let M=function(){C.dispose(),n.delete(o),o.removeEventListener("dispose",M)};var m=M;u!==void 0&&u.texture.dispose();const _=o.morphAttributes.position!==void 0,v=o.morphAttributes.normal!==void 0,p=o.morphAttributes.color!==void 0,f=o.morphAttributes.position||[],g=o.morphAttributes.normal||[],y=o.morphAttributes.color||[];let x=0;_===!0&&(x=1),v===!0&&(x=2),p===!0&&(x=3);let T=o.attributes.position.count*x,w=1;T>e.maxTextureSize&&(w=Math.ceil(T/e.maxTextureSize),T=e.maxTextureSize);const A=new Float32Array(T*w*4*d),C=new _c(A,T,w,d);C.type=pn,C.needsUpdate=!0;const E=x*4;for(let P=0;P<d;P++){const B=f[P],z=g[P],X=y[P],Y=T*w*4*P;for(let W=0;W<B.count;W++){const Z=W*E;_===!0&&(i.fromBufferAttribute(B,W),A[Y+Z+0]=i.x,A[Y+Z+1]=i.y,A[Y+Z+2]=i.z,A[Y+Z+3]=0),v===!0&&(i.fromBufferAttribute(z,W),A[Y+Z+4]=i.x,A[Y+Z+5]=i.y,A[Y+Z+6]=i.z,A[Y+Z+7]=0),p===!0&&(i.fromBufferAttribute(X,W),A[Y+Z+8]=i.x,A[Y+Z+9]=i.y,A[Y+Z+10]=i.z,A[Y+Z+11]=X.itemSize===4?i.w:1)}}u={count:d,texture:C,size:new De(T,w)},n.set(o,u),o.addEventListener("dispose",M)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)l.getUniforms().setValue(s,"morphTexture",a.morphTexture,t);else{let _=0;for(let p=0;p<c.length;p++)_+=c[p];const v=o.morphTargetsRelative?1:1-_;l.getUniforms().setValue(s,"morphTargetBaseInfluence",v),l.getUniforms().setValue(s,"morphTargetInfluences",c)}l.getUniforms().setValue(s,"morphTargetsTexture",u.texture,t),l.getUniforms().setValue(s,"morphTargetsTextureSize",u.size)}return{update:r}}function Bp(s,e,t,n){let i=new WeakMap;function r(l){const c=n.render.frame,h=l.geometry,d=e.get(l,h);if(i.get(d)!==c&&(e.update(d),i.set(d,c)),l.isInstancedMesh&&(l.hasEventListener("dispose",o)===!1&&l.addEventListener("dispose",o),i.get(l)!==c&&(t.update(l.instanceMatrix,s.ARRAY_BUFFER),l.instanceColor!==null&&t.update(l.instanceColor,s.ARRAY_BUFFER),i.set(l,c))),l.isSkinnedMesh){const u=l.skeleton;i.get(u)!==c&&(u.update(),i.set(u,c))}return d}function a(){i=new WeakMap}function o(l){const c=l.target;c.removeEventListener("dispose",o),t.remove(c.instanceMatrix),c.instanceColor!==null&&t.remove(c.instanceColor)}return{update:r,dispose:a}}const Pc=new Dt,gl=new Tc(1,1),Lc=new _c,Dc=new cd,Ic=new Ec,_l=[],vl=[],yl=new Float32Array(16),xl=new Float32Array(9),Ml=new Float32Array(4);function Ni(s,e,t){const n=s[0];if(n<=0||n>0)return s;const i=e*t;let r=_l[i];if(r===void 0&&(r=new Float32Array(i),_l[i]=r),e!==0){n.toArray(r,0);for(let a=1,o=0;a!==e;++a)o+=t,s[a].toArray(r,o)}return r}function _t(s,e){if(s.length!==e.length)return!1;for(let t=0,n=s.length;t<n;t++)if(s[t]!==e[t])return!1;return!0}function vt(s,e){for(let t=0,n=e.length;t<n;t++)s[t]=e[t]}function sr(s,e){let t=vl[e];t===void 0&&(t=new Int32Array(e),vl[e]=t);for(let n=0;n!==e;++n)t[n]=s.allocateTextureUnit();return t}function zp(s,e){const t=this.cache;t[0]!==e&&(s.uniform1f(this.addr,e),t[0]=e)}function Hp(s,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(s.uniform2f(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(_t(t,e))return;s.uniform2fv(this.addr,e),vt(t,e)}}function Vp(s,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(s.uniform3f(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else if(e.r!==void 0)(t[0]!==e.r||t[1]!==e.g||t[2]!==e.b)&&(s.uniform3f(this.addr,e.r,e.g,e.b),t[0]=e.r,t[1]=e.g,t[2]=e.b);else{if(_t(t,e))return;s.uniform3fv(this.addr,e),vt(t,e)}}function Gp(s,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(s.uniform4f(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(_t(t,e))return;s.uniform4fv(this.addr,e),vt(t,e)}}function Wp(s,e){const t=this.cache,n=e.elements;if(n===void 0){if(_t(t,e))return;s.uniformMatrix2fv(this.addr,!1,e),vt(t,e)}else{if(_t(t,n))return;Ml.set(n),s.uniformMatrix2fv(this.addr,!1,Ml),vt(t,n)}}function Xp(s,e){const t=this.cache,n=e.elements;if(n===void 0){if(_t(t,e))return;s.uniformMatrix3fv(this.addr,!1,e),vt(t,e)}else{if(_t(t,n))return;xl.set(n),s.uniformMatrix3fv(this.addr,!1,xl),vt(t,n)}}function qp(s,e){const t=this.cache,n=e.elements;if(n===void 0){if(_t(t,e))return;s.uniformMatrix4fv(this.addr,!1,e),vt(t,e)}else{if(_t(t,n))return;yl.set(n),s.uniformMatrix4fv(this.addr,!1,yl),vt(t,n)}}function $p(s,e){const t=this.cache;t[0]!==e&&(s.uniform1i(this.addr,e),t[0]=e)}function Yp(s,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(s.uniform2i(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(_t(t,e))return;s.uniform2iv(this.addr,e),vt(t,e)}}function jp(s,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(s.uniform3i(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(_t(t,e))return;s.uniform3iv(this.addr,e),vt(t,e)}}function Zp(s,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(s.uniform4i(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(_t(t,e))return;s.uniform4iv(this.addr,e),vt(t,e)}}function Kp(s,e){const t=this.cache;t[0]!==e&&(s.uniform1ui(this.addr,e),t[0]=e)}function Jp(s,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(s.uniform2ui(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(_t(t,e))return;s.uniform2uiv(this.addr,e),vt(t,e)}}function Qp(s,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(s.uniform3ui(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(_t(t,e))return;s.uniform3uiv(this.addr,e),vt(t,e)}}function em(s,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(s.uniform4ui(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(_t(t,e))return;s.uniform4uiv(this.addr,e),vt(t,e)}}function tm(s,e,t){const n=this.cache,i=t.allocateTextureUnit();n[0]!==i&&(s.uniform1i(this.addr,i),n[0]=i);let r;this.type===s.SAMPLER_2D_SHADOW?(gl.compareFunction=pc,r=gl):r=Pc,t.setTexture2D(e||r,i)}function nm(s,e,t){const n=this.cache,i=t.allocateTextureUnit();n[0]!==i&&(s.uniform1i(this.addr,i),n[0]=i),t.setTexture3D(e||Dc,i)}function im(s,e,t){const n=this.cache,i=t.allocateTextureUnit();n[0]!==i&&(s.uniform1i(this.addr,i),n[0]=i),t.setTextureCube(e||Ic,i)}function sm(s,e,t){const n=this.cache,i=t.allocateTextureUnit();n[0]!==i&&(s.uniform1i(this.addr,i),n[0]=i),t.setTexture2DArray(e||Lc,i)}function rm(s){switch(s){case 5126:return zp;case 35664:return Hp;case 35665:return Vp;case 35666:return Gp;case 35674:return Wp;case 35675:return Xp;case 35676:return qp;case 5124:case 35670:return $p;case 35667:case 35671:return Yp;case 35668:case 35672:return jp;case 35669:case 35673:return Zp;case 5125:return Kp;case 36294:return Jp;case 36295:return Qp;case 36296:return em;case 35678:case 36198:case 36298:case 36306:case 35682:return tm;case 35679:case 36299:case 36307:return nm;case 35680:case 36300:case 36308:case 36293:return im;case 36289:case 36303:case 36311:case 36292:return sm}}function am(s,e){s.uniform1fv(this.addr,e)}function om(s,e){const t=Ni(e,this.size,2);s.uniform2fv(this.addr,t)}function lm(s,e){const t=Ni(e,this.size,3);s.uniform3fv(this.addr,t)}function cm(s,e){const t=Ni(e,this.size,4);s.uniform4fv(this.addr,t)}function hm(s,e){const t=Ni(e,this.size,4);s.uniformMatrix2fv(this.addr,!1,t)}function dm(s,e){const t=Ni(e,this.size,9);s.uniformMatrix3fv(this.addr,!1,t)}function um(s,e){const t=Ni(e,this.size,16);s.uniformMatrix4fv(this.addr,!1,t)}function fm(s,e){s.uniform1iv(this.addr,e)}function pm(s,e){s.uniform2iv(this.addr,e)}function mm(s,e){s.uniform3iv(this.addr,e)}function gm(s,e){s.uniform4iv(this.addr,e)}function _m(s,e){s.uniform1uiv(this.addr,e)}function vm(s,e){s.uniform2uiv(this.addr,e)}function ym(s,e){s.uniform3uiv(this.addr,e)}function xm(s,e){s.uniform4uiv(this.addr,e)}function Mm(s,e,t){const n=this.cache,i=e.length,r=sr(t,i);_t(n,r)||(s.uniform1iv(this.addr,r),vt(n,r));for(let a=0;a!==i;++a)t.setTexture2D(e[a]||Pc,r[a])}function Sm(s,e,t){const n=this.cache,i=e.length,r=sr(t,i);_t(n,r)||(s.uniform1iv(this.addr,r),vt(n,r));for(let a=0;a!==i;++a)t.setTexture3D(e[a]||Dc,r[a])}function bm(s,e,t){const n=this.cache,i=e.length,r=sr(t,i);_t(n,r)||(s.uniform1iv(this.addr,r),vt(n,r));for(let a=0;a!==i;++a)t.setTextureCube(e[a]||Ic,r[a])}function Em(s,e,t){const n=this.cache,i=e.length,r=sr(t,i);_t(n,r)||(s.uniform1iv(this.addr,r),vt(n,r));for(let a=0;a!==i;++a)t.setTexture2DArray(e[a]||Lc,r[a])}function wm(s){switch(s){case 5126:return am;case 35664:return om;case 35665:return lm;case 35666:return cm;case 35674:return hm;case 35675:return dm;case 35676:return um;case 5124:case 35670:return fm;case 35667:case 35671:return pm;case 35668:case 35672:return mm;case 35669:case 35673:return gm;case 5125:return _m;case 36294:return vm;case 36295:return ym;case 36296:return xm;case 35678:case 36198:case 36298:case 36306:case 35682:return Mm;case 35679:case 36299:case 36307:return Sm;case 35680:case 36300:case 36308:case 36293:return bm;case 36289:case 36303:case 36311:case 36292:return Em}}class Tm{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.setValue=rm(t.type)}}class Am{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=wm(t.type)}}class Rm{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,n){const i=this.seq;for(let r=0,a=i.length;r!==a;++r){const o=i[r];o.setValue(e,t[o.id],n)}}}const Gr=/(\w+)(\])?(\[|\.)?/g;function Sl(s,e){s.seq.push(e),s.map[e.id]=e}function Cm(s,e,t){const n=s.name,i=n.length;for(Gr.lastIndex=0;;){const r=Gr.exec(n),a=Gr.lastIndex;let o=r[1];const l=r[2]==="]",c=r[3];if(l&&(o=o|0),c===void 0||c==="["&&a+2===i){Sl(t,c===void 0?new Tm(o,s,e):new Am(o,s,e));break}else{let d=t.map[o];d===void 0&&(d=new Rm(o),Sl(t,d)),t=d}}}class Ws{constructor(e,t){this.seq=[],this.map={};const n=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let i=0;i<n;++i){const r=e.getActiveUniform(t,i),a=e.getUniformLocation(t,r.name);Cm(r,a,this)}}setValue(e,t,n,i){const r=this.map[t];r!==void 0&&r.setValue(e,n,i)}setOptional(e,t,n){const i=t[n];i!==void 0&&this.setValue(e,n,i)}static upload(e,t,n,i){for(let r=0,a=t.length;r!==a;++r){const o=t[r],l=n[o.id];l.needsUpdate!==!1&&o.setValue(e,l.value,i)}}static seqWithValue(e,t){const n=[];for(let i=0,r=e.length;i!==r;++i){const a=e[i];a.id in t&&n.push(a)}return n}}function bl(s,e,t){const n=s.createShader(e);return s.shaderSource(n,t),s.compileShader(n),n}const Pm=37297;let Lm=0;function Dm(s,e){const t=s.split(`
`),n=[],i=Math.max(e-6,0),r=Math.min(e+6,t.length);for(let a=i;a<r;a++){const o=a+1;n.push(`${o===e?">":" "} ${o}: ${t[a]}`)}return n.join(`
`)}const El=new Ne;function Im(s){Ye._getMatrix(El,Ye.workingColorSpace,s);const e=`mat3( ${El.elements.map(t=>t.toFixed(4))} )`;switch(Ye.getTransfer(s)){case js:return[e,"LinearTransferOETF"];case et:return[e,"sRGBTransferOETF"];default:return console.warn("THREE.WebGLProgram: Unsupported color space: ",s),[e,"LinearTransferOETF"]}}function wl(s,e,t){const n=s.getShaderParameter(e,s.COMPILE_STATUS),i=s.getShaderInfoLog(e).trim();if(n&&i==="")return"";const r=/ERROR: 0:(\d+)/.exec(i);if(r){const a=parseInt(r[1]);return t.toUpperCase()+`

`+i+`

`+Dm(s.getShaderSource(e),a)}else return i}function Um(s,e){const t=Im(e);return[`vec4 ${s}( vec4 value ) {`,`	return ${t[1]}( vec4( value.rgb * ${t[0]}, value.a ) );`,"}"].join(`
`)}function Fm(s,e){let t;switch(e){case Nh:t="Linear";break;case kh:t="Reinhard";break;case Oh:t="Cineon";break;case nc:t="ACESFilmic";break;case zh:t="AgX";break;case Hh:t="Neutral";break;case Bh:t="Custom";break;default:console.warn("THREE.WebGLProgram: Unsupported toneMapping:",e),t="Linear"}return"vec3 "+s+"( vec3 color ) { return "+t+"ToneMapping( color ); }"}const Fs=new I;function Nm(){Ye.getLuminanceCoefficients(Fs);const s=Fs.x.toFixed(4),e=Fs.y.toFixed(4),t=Fs.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${s}, ${e}, ${t} );`,"	return dot( weights, rgb );","}"].join(`
`)}function km(s){return[s.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",s.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter($i).join(`
`)}function Om(s){const e=[];for(const t in s){const n=s[t];n!==!1&&e.push("#define "+t+" "+n)}return e.join(`
`)}function Bm(s,e){const t={},n=s.getProgramParameter(e,s.ACTIVE_ATTRIBUTES);for(let i=0;i<n;i++){const r=s.getActiveAttrib(e,i),a=r.name;let o=1;r.type===s.FLOAT_MAT2&&(o=2),r.type===s.FLOAT_MAT3&&(o=3),r.type===s.FLOAT_MAT4&&(o=4),t[a]={type:r.type,location:s.getAttribLocation(e,a),locationSize:o}}return t}function $i(s){return s!==""}function Tl(s,e){const t=e.numSpotLightShadows+e.numSpotLightMaps-e.numSpotLightShadowsWithMaps;return s.replace(/NUM_DIR_LIGHTS/g,e.numDirLights).replace(/NUM_SPOT_LIGHTS/g,e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,t).replace(/NUM_RECT_AREA_LIGHTS/g,e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,e.numPointLights).replace(/NUM_HEMI_LIGHTS/g,e.numHemiLights).replace(/NUM_DIR_LIGHT_SHADOWS/g,e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,e.numPointLightShadows)}function Al(s,e){return s.replace(/NUM_CLIPPING_PLANES/g,e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,e.numClippingPlanes-e.numClipIntersection)}const zm=/^[ \t]*#include +<([\w\d./]+)>/gm;function Fa(s){return s.replace(zm,Vm)}const Hm=new Map;function Vm(s,e){let t=Be[e];if(t===void 0){const n=Hm.get(e);if(n!==void 0)t=Be[n],console.warn('THREE.WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.',e,n);else throw new Error("Can not resolve #include <"+e+">")}return Fa(t)}const Gm=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function Rl(s){return s.replace(Gm,Wm)}function Wm(s,e,t,n){let i="";for(let r=parseInt(e);r<parseInt(t);r++)i+=n.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return i}function Cl(s){let e=`precision ${s.precision} float;
	precision ${s.precision} int;
	precision ${s.precision} sampler2D;
	precision ${s.precision} samplerCube;
	precision ${s.precision} sampler3D;
	precision ${s.precision} sampler2DArray;
	precision ${s.precision} sampler2DShadow;
	precision ${s.precision} samplerCubeShadow;
	precision ${s.precision} sampler2DArrayShadow;
	precision ${s.precision} isampler2D;
	precision ${s.precision} isampler3D;
	precision ${s.precision} isamplerCube;
	precision ${s.precision} isampler2DArray;
	precision ${s.precision} usampler2D;
	precision ${s.precision} usampler3D;
	precision ${s.precision} usamplerCube;
	precision ${s.precision} usampler2DArray;
	`;return s.precision==="highp"?e+=`
#define HIGH_PRECISION`:s.precision==="mediump"?e+=`
#define MEDIUM_PRECISION`:s.precision==="lowp"&&(e+=`
#define LOW_PRECISION`),e}function Xm(s){let e="SHADOWMAP_TYPE_BASIC";return s.shadowMapType===ec?e="SHADOWMAP_TYPE_PCF":s.shadowMapType===tc?e="SHADOWMAP_TYPE_PCF_SOFT":s.shadowMapType===fn&&(e="SHADOWMAP_TYPE_VSM"),e}function qm(s){let e="ENVMAP_TYPE_CUBE";if(s.envMap)switch(s.envMapMode){case Ri:case Ci:e="ENVMAP_TYPE_CUBE";break;case tr:e="ENVMAP_TYPE_CUBE_UV";break}return e}function $m(s){let e="ENVMAP_MODE_REFLECTION";if(s.envMap)switch(s.envMapMode){case Ci:e="ENVMAP_MODE_REFRACTION";break}return e}function Ym(s){let e="ENVMAP_BLENDING_NONE";if(s.envMap)switch(s.combine){case qa:e="ENVMAP_BLENDING_MULTIPLY";break;case Uh:e="ENVMAP_BLENDING_MIX";break;case Fh:e="ENVMAP_BLENDING_ADD";break}return e}function jm(s){const e=s.envMapCubeUVHeight;if(e===null)return null;const t=Math.log2(e)-2,n=1/e;return{texelWidth:1/(3*Math.max(Math.pow(2,t),112)),texelHeight:n,maxMip:t}}function Zm(s,e,t,n){const i=s.getContext(),r=t.defines;let a=t.vertexShader,o=t.fragmentShader;const l=Xm(t),c=qm(t),h=$m(t),d=Ym(t),u=jm(t),m=km(t),_=Om(r),v=i.createProgram();let p,f,g=t.glslVersion?"#version "+t.glslVersion+`
`:"";t.isRawShaderMaterial?(p=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,_].filter($i).join(`
`),p.length>0&&(p+=`
`),f=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,_].filter($i).join(`
`),f.length>0&&(f+=`
`)):(p=[Cl(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,_,t.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",t.batching?"#define USE_BATCHING":"",t.batchingColor?"#define USE_BATCHING_COLOR":"",t.instancing?"#define USE_INSTANCING":"",t.instancingColor?"#define USE_INSTANCING_COLOR":"",t.instancingMorph?"#define USE_INSTANCING_MORPH":"",t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.map?"#define USE_MAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+h:"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.displacementMap?"#define USE_DISPLACEMENTMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.mapUv?"#define MAP_UV "+t.mapUv:"",t.alphaMapUv?"#define ALPHAMAP_UV "+t.alphaMapUv:"",t.lightMapUv?"#define LIGHTMAP_UV "+t.lightMapUv:"",t.aoMapUv?"#define AOMAP_UV "+t.aoMapUv:"",t.emissiveMapUv?"#define EMISSIVEMAP_UV "+t.emissiveMapUv:"",t.bumpMapUv?"#define BUMPMAP_UV "+t.bumpMapUv:"",t.normalMapUv?"#define NORMALMAP_UV "+t.normalMapUv:"",t.displacementMapUv?"#define DISPLACEMENTMAP_UV "+t.displacementMapUv:"",t.metalnessMapUv?"#define METALNESSMAP_UV "+t.metalnessMapUv:"",t.roughnessMapUv?"#define ROUGHNESSMAP_UV "+t.roughnessMapUv:"",t.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+t.anisotropyMapUv:"",t.clearcoatMapUv?"#define CLEARCOATMAP_UV "+t.clearcoatMapUv:"",t.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+t.clearcoatNormalMapUv:"",t.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+t.clearcoatRoughnessMapUv:"",t.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+t.iridescenceMapUv:"",t.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+t.iridescenceThicknessMapUv:"",t.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+t.sheenColorMapUv:"",t.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+t.sheenRoughnessMapUv:"",t.specularMapUv?"#define SPECULARMAP_UV "+t.specularMapUv:"",t.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+t.specularColorMapUv:"",t.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+t.specularIntensityMapUv:"",t.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+t.transmissionMapUv:"",t.thicknessMapUv?"#define THICKNESSMAP_UV "+t.thicknessMapUv:"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.flatShading?"#define FLAT_SHADED":"",t.skinning?"#define USE_SKINNING":"",t.morphTargets?"#define USE_MORPHTARGETS":"",t.morphNormals&&t.flatShading===!1?"#define USE_MORPHNORMALS":"",t.morphColors?"#define USE_MORPHCOLORS":"",t.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+t.morphTextureStride:"",t.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+t.morphTargetsCount:"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.sizeAttenuation?"#define USE_SIZEATTENUATION":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.logarithmicDepthBuffer?"#define USE_LOGDEPTHBUF":"",t.reverseDepthBuffer?"#define USE_REVERSEDEPTHBUF":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter($i).join(`
`),f=[Cl(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,_,t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",t.map?"#define USE_MAP":"",t.matcap?"#define USE_MATCAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+c:"",t.envMap?"#define "+h:"",t.envMap?"#define "+d:"",u?"#define CUBEUV_TEXEL_WIDTH "+u.texelWidth:"",u?"#define CUBEUV_TEXEL_HEIGHT "+u.texelHeight:"",u?"#define CUBEUV_MAX_MIP "+u.maxMip+".0":"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoat?"#define USE_CLEARCOAT":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.dispersion?"#define USE_DISPERSION":"",t.iridescence?"#define USE_IRIDESCENCE":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaTest?"#define USE_ALPHATEST":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.sheen?"#define USE_SHEEN":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors||t.instancingColor||t.batchingColor?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.gradientMap?"#define USE_GRADIENTMAP":"",t.flatShading?"#define FLAT_SHADED":"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",t.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",t.logarithmicDepthBuffer?"#define USE_LOGDEPTHBUF":"",t.reverseDepthBuffer?"#define USE_REVERSEDEPTHBUF":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",t.toneMapping!==Cn?"#define TONE_MAPPING":"",t.toneMapping!==Cn?Be.tonemapping_pars_fragment:"",t.toneMapping!==Cn?Fm("toneMapping",t.toneMapping):"",t.dithering?"#define DITHERING":"",t.opaque?"#define OPAQUE":"",Be.colorspace_pars_fragment,Um("linearToOutputTexel",t.outputColorSpace),Nm(),t.useDepthPacking?"#define DEPTH_PACKING "+t.depthPacking:"",`
`].filter($i).join(`
`)),a=Fa(a),a=Tl(a,t),a=Al(a,t),o=Fa(o),o=Tl(o,t),o=Al(o,t),a=Rl(a),o=Rl(o),t.isRawShaderMaterial!==!0&&(g=`#version 300 es
`,p=[m,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+p,f=["#define varying in",t.glslVersion===Lo?"":"layout(location = 0) out highp vec4 pc_fragColor;",t.glslVersion===Lo?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+f);const y=g+p+a,x=g+f+o,T=bl(i,i.VERTEX_SHADER,y),w=bl(i,i.FRAGMENT_SHADER,x);i.attachShader(v,T),i.attachShader(v,w),t.index0AttributeName!==void 0?i.bindAttribLocation(v,0,t.index0AttributeName):t.morphTargets===!0&&i.bindAttribLocation(v,0,"position"),i.linkProgram(v);function A(P){if(s.debug.checkShaderErrors){const B=i.getProgramInfoLog(v).trim(),z=i.getShaderInfoLog(T).trim(),X=i.getShaderInfoLog(w).trim();let Y=!0,W=!0;if(i.getProgramParameter(v,i.LINK_STATUS)===!1)if(Y=!1,typeof s.debug.onShaderError=="function")s.debug.onShaderError(i,v,T,w);else{const Z=wl(i,T,"vertex"),V=wl(i,w,"fragment");console.error("THREE.WebGLProgram: Shader Error "+i.getError()+" - VALIDATE_STATUS "+i.getProgramParameter(v,i.VALIDATE_STATUS)+`

Material Name: `+P.name+`
Material Type: `+P.type+`

Program Info Log: `+B+`
`+Z+`
`+V)}else B!==""?console.warn("THREE.WebGLProgram: Program Info Log:",B):(z===""||X==="")&&(W=!1);W&&(P.diagnostics={runnable:Y,programLog:B,vertexShader:{log:z,prefix:p},fragmentShader:{log:X,prefix:f}})}i.deleteShader(T),i.deleteShader(w),C=new Ws(i,v),E=Bm(i,v)}let C;this.getUniforms=function(){return C===void 0&&A(this),C};let E;this.getAttributes=function(){return E===void 0&&A(this),E};let M=t.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return M===!1&&(M=i.getProgramParameter(v,Pm)),M},this.destroy=function(){n.releaseStatesOfProgram(this),i.deleteProgram(v),this.program=void 0},this.type=t.shaderType,this.name=t.shaderName,this.id=Lm++,this.cacheKey=e,this.usedTimes=1,this.program=v,this.vertexShader=T,this.fragmentShader=w,this}let Km=0;class Jm{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e){const t=e.vertexShader,n=e.fragmentShader,i=this._getShaderStage(t),r=this._getShaderStage(n),a=this._getShaderCacheForMaterial(e);return a.has(i)===!1&&(a.add(i),i.usedTimes++),a.has(r)===!1&&(a.add(r),r.usedTimes++),this}remove(e){const t=this.materialCache.get(e);for(const n of t)n.usedTimes--,n.usedTimes===0&&this.shaderCache.delete(n.code);return this.materialCache.delete(e),this}getVertexShaderID(e){return this._getShaderStage(e.vertexShader).id}getFragmentShaderID(e){return this._getShaderStage(e.fragmentShader).id}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){const t=this.materialCache;let n=t.get(e);return n===void 0&&(n=new Set,t.set(e,n)),n}_getShaderStage(e){const t=this.shaderCache;let n=t.get(e);return n===void 0&&(n=new Qm(e),t.set(e,n)),n}}class Qm{constructor(e){this.id=Km++,this.code=e,this.usedTimes=0}}function eg(s,e,t,n,i,r,a){const o=new vc,l=new Jm,c=new Set,h=[],d=i.logarithmicDepthBuffer,u=i.vertexTextures;let m=i.precision;const _={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distanceRGBA",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function v(E){return c.add(E),E===0?"uv":`uv${E}`}function p(E,M,P,B,z){const X=B.fog,Y=z.geometry,W=E.isMeshStandardMaterial?B.environment:null,Z=(E.isMeshStandardMaterial?t:e).get(E.envMap||W),V=Z&&Z.mapping===tr?Z.image.height:null,te=_[E.type];E.precision!==null&&(m=i.getMaxPrecision(E.precision),m!==E.precision&&console.warn("THREE.WebGLProgram.getParameters:",E.precision,"not supported, using",m,"instead."));const ue=Y.morphAttributes.position||Y.morphAttributes.normal||Y.morphAttributes.color,be=ue!==void 0?ue.length:0;let Ue=0;Y.morphAttributes.position!==void 0&&(Ue=1),Y.morphAttributes.normal!==void 0&&(Ue=2),Y.morphAttributes.color!==void 0&&(Ue=3);let je,q,ee,ye;if(te){const Qe=nn[te];je=Qe.vertexShader,q=Qe.fragmentShader}else je=E.vertexShader,q=E.fragmentShader,l.update(E),ee=l.getVertexShaderID(E),ye=l.getFragmentShaderID(E);const ie=s.getRenderTarget(),le=s.state.buffers.depth.getReversed(),Ae=z.isInstancedMesh===!0,ze=z.isBatchedMesh===!0,st=!!E.map,Ge=!!E.matcap,lt=!!Z,L=!!E.aoMap,se=!!E.lightMap,he=!!E.bumpMap,Ce=!!E.normalMap,xe=!!E.displacementMap,Ie=!!E.emissiveMap,ge=!!E.metalnessMap,R=!!E.roughnessMap,S=E.anisotropy>0,N=E.clearcoat>0,$=E.dispersion>0,K=E.iridescence>0,k=E.sheen>0,Se=E.transmission>0,re=S&&!!E.anisotropyMap,pe=N&&!!E.clearcoatMap,He=N&&!!E.clearcoatNormalMap,Q=N&&!!E.clearcoatRoughnessMap,fe=K&&!!E.iridescenceMap,Ee=K&&!!E.iridescenceThicknessMap,Me=k&&!!E.sheenColorMap,_e=k&&!!E.sheenRoughnessMap,Ve=!!E.specularMap,Oe=!!E.specularColorMap,nt=!!E.specularIntensityMap,D=Se&&!!E.transmissionMap,ae=Se&&!!E.thicknessMap,G=!!E.gradientMap,j=!!E.alphaMap,de=E.alphaTest>0,ce=!!E.alphaHash,Fe=!!E.extensions;let ct=Cn;E.toneMapped&&(ie===null||ie.isXRRenderTarget===!0)&&(ct=s.toneMapping);const Et={shaderID:te,shaderType:E.type,shaderName:E.name,vertexShader:je,fragmentShader:q,defines:E.defines,customVertexShaderID:ee,customFragmentShaderID:ye,isRawShaderMaterial:E.isRawShaderMaterial===!0,glslVersion:E.glslVersion,precision:m,batching:ze,batchingColor:ze&&z._colorsTexture!==null,instancing:Ae,instancingColor:Ae&&z.instanceColor!==null,instancingMorph:Ae&&z.morphTexture!==null,supportsVertexTextures:u,outputColorSpace:ie===null?s.outputColorSpace:ie.isXRRenderTarget===!0?ie.texture.colorSpace:Di,alphaToCoverage:!!E.alphaToCoverage,map:st,matcap:Ge,envMap:lt,envMapMode:lt&&Z.mapping,envMapCubeUVHeight:V,aoMap:L,lightMap:se,bumpMap:he,normalMap:Ce,displacementMap:u&&xe,emissiveMap:Ie,normalMapObjectSpace:Ce&&E.normalMapType===Xh,normalMapTangentSpace:Ce&&E.normalMapType===Qa,metalnessMap:ge,roughnessMap:R,anisotropy:S,anisotropyMap:re,clearcoat:N,clearcoatMap:pe,clearcoatNormalMap:He,clearcoatRoughnessMap:Q,dispersion:$,iridescence:K,iridescenceMap:fe,iridescenceThicknessMap:Ee,sheen:k,sheenColorMap:Me,sheenRoughnessMap:_e,specularMap:Ve,specularColorMap:Oe,specularIntensityMap:nt,transmission:Se,transmissionMap:D,thicknessMap:ae,gradientMap:G,opaque:E.transparent===!1&&E.blending===Ei&&E.alphaToCoverage===!1,alphaMap:j,alphaTest:de,alphaHash:ce,combine:E.combine,mapUv:st&&v(E.map.channel),aoMapUv:L&&v(E.aoMap.channel),lightMapUv:se&&v(E.lightMap.channel),bumpMapUv:he&&v(E.bumpMap.channel),normalMapUv:Ce&&v(E.normalMap.channel),displacementMapUv:xe&&v(E.displacementMap.channel),emissiveMapUv:Ie&&v(E.emissiveMap.channel),metalnessMapUv:ge&&v(E.metalnessMap.channel),roughnessMapUv:R&&v(E.roughnessMap.channel),anisotropyMapUv:re&&v(E.anisotropyMap.channel),clearcoatMapUv:pe&&v(E.clearcoatMap.channel),clearcoatNormalMapUv:He&&v(E.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:Q&&v(E.clearcoatRoughnessMap.channel),iridescenceMapUv:fe&&v(E.iridescenceMap.channel),iridescenceThicknessMapUv:Ee&&v(E.iridescenceThicknessMap.channel),sheenColorMapUv:Me&&v(E.sheenColorMap.channel),sheenRoughnessMapUv:_e&&v(E.sheenRoughnessMap.channel),specularMapUv:Ve&&v(E.specularMap.channel),specularColorMapUv:Oe&&v(E.specularColorMap.channel),specularIntensityMapUv:nt&&v(E.specularIntensityMap.channel),transmissionMapUv:D&&v(E.transmissionMap.channel),thicknessMapUv:ae&&v(E.thicknessMap.channel),alphaMapUv:j&&v(E.alphaMap.channel),vertexTangents:!!Y.attributes.tangent&&(Ce||S),vertexColors:E.vertexColors,vertexAlphas:E.vertexColors===!0&&!!Y.attributes.color&&Y.attributes.color.itemSize===4,pointsUvs:z.isPoints===!0&&!!Y.attributes.uv&&(st||j),fog:!!X,useFog:E.fog===!0,fogExp2:!!X&&X.isFogExp2,flatShading:E.flatShading===!0,sizeAttenuation:E.sizeAttenuation===!0,logarithmicDepthBuffer:d,reverseDepthBuffer:le,skinning:z.isSkinnedMesh===!0,morphTargets:Y.morphAttributes.position!==void 0,morphNormals:Y.morphAttributes.normal!==void 0,morphColors:Y.morphAttributes.color!==void 0,morphTargetsCount:be,morphTextureStride:Ue,numDirLights:M.directional.length,numPointLights:M.point.length,numSpotLights:M.spot.length,numSpotLightMaps:M.spotLightMap.length,numRectAreaLights:M.rectArea.length,numHemiLights:M.hemi.length,numDirLightShadows:M.directionalShadowMap.length,numPointLightShadows:M.pointShadowMap.length,numSpotLightShadows:M.spotShadowMap.length,numSpotLightShadowsWithMaps:M.numSpotLightShadowsWithMaps,numLightProbes:M.numLightProbes,numClippingPlanes:a.numPlanes,numClipIntersection:a.numIntersection,dithering:E.dithering,shadowMapEnabled:s.shadowMap.enabled&&P.length>0,shadowMapType:s.shadowMap.type,toneMapping:ct,decodeVideoTexture:st&&E.map.isVideoTexture===!0&&Ye.getTransfer(E.map.colorSpace)===et,decodeVideoTextureEmissive:Ie&&E.emissiveMap.isVideoTexture===!0&&Ye.getTransfer(E.emissiveMap.colorSpace)===et,premultipliedAlpha:E.premultipliedAlpha,doubleSided:E.side===Lt,flipSided:E.side===At,useDepthPacking:E.depthPacking>=0,depthPacking:E.depthPacking||0,index0AttributeName:E.index0AttributeName,extensionClipCullDistance:Fe&&E.extensions.clipCullDistance===!0&&n.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(Fe&&E.extensions.multiDraw===!0||ze)&&n.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:n.has("KHR_parallel_shader_compile"),customProgramCacheKey:E.customProgramCacheKey()};return Et.vertexUv1s=c.has(1),Et.vertexUv2s=c.has(2),Et.vertexUv3s=c.has(3),c.clear(),Et}function f(E){const M=[];if(E.shaderID?M.push(E.shaderID):(M.push(E.customVertexShaderID),M.push(E.customFragmentShaderID)),E.defines!==void 0)for(const P in E.defines)M.push(P),M.push(E.defines[P]);return E.isRawShaderMaterial===!1&&(g(M,E),y(M,E),M.push(s.outputColorSpace)),M.push(E.customProgramCacheKey),M.join()}function g(E,M){E.push(M.precision),E.push(M.outputColorSpace),E.push(M.envMapMode),E.push(M.envMapCubeUVHeight),E.push(M.mapUv),E.push(M.alphaMapUv),E.push(M.lightMapUv),E.push(M.aoMapUv),E.push(M.bumpMapUv),E.push(M.normalMapUv),E.push(M.displacementMapUv),E.push(M.emissiveMapUv),E.push(M.metalnessMapUv),E.push(M.roughnessMapUv),E.push(M.anisotropyMapUv),E.push(M.clearcoatMapUv),E.push(M.clearcoatNormalMapUv),E.push(M.clearcoatRoughnessMapUv),E.push(M.iridescenceMapUv),E.push(M.iridescenceThicknessMapUv),E.push(M.sheenColorMapUv),E.push(M.sheenRoughnessMapUv),E.push(M.specularMapUv),E.push(M.specularColorMapUv),E.push(M.specularIntensityMapUv),E.push(M.transmissionMapUv),E.push(M.thicknessMapUv),E.push(M.combine),E.push(M.fogExp2),E.push(M.sizeAttenuation),E.push(M.morphTargetsCount),E.push(M.morphAttributeCount),E.push(M.numDirLights),E.push(M.numPointLights),E.push(M.numSpotLights),E.push(M.numSpotLightMaps),E.push(M.numHemiLights),E.push(M.numRectAreaLights),E.push(M.numDirLightShadows),E.push(M.numPointLightShadows),E.push(M.numSpotLightShadows),E.push(M.numSpotLightShadowsWithMaps),E.push(M.numLightProbes),E.push(M.shadowMapType),E.push(M.toneMapping),E.push(M.numClippingPlanes),E.push(M.numClipIntersection),E.push(M.depthPacking)}function y(E,M){o.disableAll(),M.supportsVertexTextures&&o.enable(0),M.instancing&&o.enable(1),M.instancingColor&&o.enable(2),M.instancingMorph&&o.enable(3),M.matcap&&o.enable(4),M.envMap&&o.enable(5),M.normalMapObjectSpace&&o.enable(6),M.normalMapTangentSpace&&o.enable(7),M.clearcoat&&o.enable(8),M.iridescence&&o.enable(9),M.alphaTest&&o.enable(10),M.vertexColors&&o.enable(11),M.vertexAlphas&&o.enable(12),M.vertexUv1s&&o.enable(13),M.vertexUv2s&&o.enable(14),M.vertexUv3s&&o.enable(15),M.vertexTangents&&o.enable(16),M.anisotropy&&o.enable(17),M.alphaHash&&o.enable(18),M.batching&&o.enable(19),M.dispersion&&o.enable(20),M.batchingColor&&o.enable(21),E.push(o.mask),o.disableAll(),M.fog&&o.enable(0),M.useFog&&o.enable(1),M.flatShading&&o.enable(2),M.logarithmicDepthBuffer&&o.enable(3),M.reverseDepthBuffer&&o.enable(4),M.skinning&&o.enable(5),M.morphTargets&&o.enable(6),M.morphNormals&&o.enable(7),M.morphColors&&o.enable(8),M.premultipliedAlpha&&o.enable(9),M.shadowMapEnabled&&o.enable(10),M.doubleSided&&o.enable(11),M.flipSided&&o.enable(12),M.useDepthPacking&&o.enable(13),M.dithering&&o.enable(14),M.transmission&&o.enable(15),M.sheen&&o.enable(16),M.opaque&&o.enable(17),M.pointsUvs&&o.enable(18),M.decodeVideoTexture&&o.enable(19),M.decodeVideoTextureEmissive&&o.enable(20),M.alphaToCoverage&&o.enable(21),E.push(o.mask)}function x(E){const M=_[E.type];let P;if(M){const B=nn[M];P=Md.clone(B.uniforms)}else P=E.uniforms;return P}function T(E,M){let P;for(let B=0,z=h.length;B<z;B++){const X=h[B];if(X.cacheKey===M){P=X,++P.usedTimes;break}}return P===void 0&&(P=new Zm(s,M,E,r),h.push(P)),P}function w(E){if(--E.usedTimes===0){const M=h.indexOf(E);h[M]=h[h.length-1],h.pop(),E.destroy()}}function A(E){l.remove(E)}function C(){l.dispose()}return{getParameters:p,getProgramCacheKey:f,getUniforms:x,acquireProgram:T,releaseProgram:w,releaseShaderCache:A,programs:h,dispose:C}}function tg(){let s=new WeakMap;function e(a){return s.has(a)}function t(a){let o=s.get(a);return o===void 0&&(o={},s.set(a,o)),o}function n(a){s.delete(a)}function i(a,o,l){s.get(a)[o]=l}function r(){s=new WeakMap}return{has:e,get:t,remove:n,update:i,dispose:r}}function ng(s,e){return s.groupOrder!==e.groupOrder?s.groupOrder-e.groupOrder:s.renderOrder!==e.renderOrder?s.renderOrder-e.renderOrder:s.material.id!==e.material.id?s.material.id-e.material.id:s.z!==e.z?s.z-e.z:s.id-e.id}function Pl(s,e){return s.groupOrder!==e.groupOrder?s.groupOrder-e.groupOrder:s.renderOrder!==e.renderOrder?s.renderOrder-e.renderOrder:s.z!==e.z?e.z-s.z:s.id-e.id}function Ll(){const s=[];let e=0;const t=[],n=[],i=[];function r(){e=0,t.length=0,n.length=0,i.length=0}function a(d,u,m,_,v,p){let f=s[e];return f===void 0?(f={id:d.id,object:d,geometry:u,material:m,groupOrder:_,renderOrder:d.renderOrder,z:v,group:p},s[e]=f):(f.id=d.id,f.object=d,f.geometry=u,f.material=m,f.groupOrder=_,f.renderOrder=d.renderOrder,f.z=v,f.group=p),e++,f}function o(d,u,m,_,v,p){const f=a(d,u,m,_,v,p);m.transmission>0?n.push(f):m.transparent===!0?i.push(f):t.push(f)}function l(d,u,m,_,v,p){const f=a(d,u,m,_,v,p);m.transmission>0?n.unshift(f):m.transparent===!0?i.unshift(f):t.unshift(f)}function c(d,u){t.length>1&&t.sort(d||ng),n.length>1&&n.sort(u||Pl),i.length>1&&i.sort(u||Pl)}function h(){for(let d=e,u=s.length;d<u;d++){const m=s[d];if(m.id===null)break;m.id=null,m.object=null,m.geometry=null,m.material=null,m.group=null}}return{opaque:t,transmissive:n,transparent:i,init:r,push:o,unshift:l,finish:h,sort:c}}function ig(){let s=new WeakMap;function e(n,i){const r=s.get(n);let a;return r===void 0?(a=new Ll,s.set(n,[a])):i>=r.length?(a=new Ll,r.push(a)):a=r[i],a}function t(){s=new WeakMap}return{get:e,dispose:t}}function sg(){const s={};return{get:function(e){if(s[e.id]!==void 0)return s[e.id];let t;switch(e.type){case"DirectionalLight":t={direction:new I,color:new ke};break;case"SpotLight":t={position:new I,direction:new I,color:new ke,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":t={position:new I,color:new ke,distance:0,decay:0};break;case"HemisphereLight":t={direction:new I,skyColor:new ke,groundColor:new ke};break;case"RectAreaLight":t={color:new ke,position:new I,halfWidth:new I,halfHeight:new I};break}return s[e.id]=t,t}}}function rg(){const s={};return{get:function(e){if(s[e.id]!==void 0)return s[e.id];let t;switch(e.type){case"DirectionalLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new De};break;case"SpotLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new De};break;case"PointLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new De,shadowCameraNear:1,shadowCameraFar:1e3};break}return s[e.id]=t,t}}}let ag=0;function og(s,e){return(e.castShadow?2:0)-(s.castShadow?2:0)+(e.map?1:0)-(s.map?1:0)}function lg(s){const e=new sg,t=rg(),n={version:0,hash:{directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let c=0;c<9;c++)n.probe.push(new I);const i=new I,r=new at,a=new at;function o(c){let h=0,d=0,u=0;for(let E=0;E<9;E++)n.probe[E].set(0,0,0);let m=0,_=0,v=0,p=0,f=0,g=0,y=0,x=0,T=0,w=0,A=0;c.sort(og);for(let E=0,M=c.length;E<M;E++){const P=c[E],B=P.color,z=P.intensity,X=P.distance,Y=P.shadow&&P.shadow.map?P.shadow.map.texture:null;if(P.isAmbientLight)h+=B.r*z,d+=B.g*z,u+=B.b*z;else if(P.isLightProbe){for(let W=0;W<9;W++)n.probe[W].addScaledVector(P.sh.coefficients[W],z);A++}else if(P.isDirectionalLight){const W=e.get(P);if(W.color.copy(P.color).multiplyScalar(P.intensity),P.castShadow){const Z=P.shadow,V=t.get(P);V.shadowIntensity=Z.intensity,V.shadowBias=Z.bias,V.shadowNormalBias=Z.normalBias,V.shadowRadius=Z.radius,V.shadowMapSize=Z.mapSize,n.directionalShadow[m]=V,n.directionalShadowMap[m]=Y,n.directionalShadowMatrix[m]=P.shadow.matrix,g++}n.directional[m]=W,m++}else if(P.isSpotLight){const W=e.get(P);W.position.setFromMatrixPosition(P.matrixWorld),W.color.copy(B).multiplyScalar(z),W.distance=X,W.coneCos=Math.cos(P.angle),W.penumbraCos=Math.cos(P.angle*(1-P.penumbra)),W.decay=P.decay,n.spot[v]=W;const Z=P.shadow;if(P.map&&(n.spotLightMap[T]=P.map,T++,Z.updateMatrices(P),P.castShadow&&w++),n.spotLightMatrix[v]=Z.matrix,P.castShadow){const V=t.get(P);V.shadowIntensity=Z.intensity,V.shadowBias=Z.bias,V.shadowNormalBias=Z.normalBias,V.shadowRadius=Z.radius,V.shadowMapSize=Z.mapSize,n.spotShadow[v]=V,n.spotShadowMap[v]=Y,x++}v++}else if(P.isRectAreaLight){const W=e.get(P);W.color.copy(B).multiplyScalar(z),W.halfWidth.set(P.width*.5,0,0),W.halfHeight.set(0,P.height*.5,0),n.rectArea[p]=W,p++}else if(P.isPointLight){const W=e.get(P);if(W.color.copy(P.color).multiplyScalar(P.intensity),W.distance=P.distance,W.decay=P.decay,P.castShadow){const Z=P.shadow,V=t.get(P);V.shadowIntensity=Z.intensity,V.shadowBias=Z.bias,V.shadowNormalBias=Z.normalBias,V.shadowRadius=Z.radius,V.shadowMapSize=Z.mapSize,V.shadowCameraNear=Z.camera.near,V.shadowCameraFar=Z.camera.far,n.pointShadow[_]=V,n.pointShadowMap[_]=Y,n.pointShadowMatrix[_]=P.shadow.matrix,y++}n.point[_]=W,_++}else if(P.isHemisphereLight){const W=e.get(P);W.skyColor.copy(P.color).multiplyScalar(z),W.groundColor.copy(P.groundColor).multiplyScalar(z),n.hemi[f]=W,f++}}p>0&&(s.has("OES_texture_float_linear")===!0?(n.rectAreaLTC1=ne.LTC_FLOAT_1,n.rectAreaLTC2=ne.LTC_FLOAT_2):(n.rectAreaLTC1=ne.LTC_HALF_1,n.rectAreaLTC2=ne.LTC_HALF_2)),n.ambient[0]=h,n.ambient[1]=d,n.ambient[2]=u;const C=n.hash;(C.directionalLength!==m||C.pointLength!==_||C.spotLength!==v||C.rectAreaLength!==p||C.hemiLength!==f||C.numDirectionalShadows!==g||C.numPointShadows!==y||C.numSpotShadows!==x||C.numSpotMaps!==T||C.numLightProbes!==A)&&(n.directional.length=m,n.spot.length=v,n.rectArea.length=p,n.point.length=_,n.hemi.length=f,n.directionalShadow.length=g,n.directionalShadowMap.length=g,n.pointShadow.length=y,n.pointShadowMap.length=y,n.spotShadow.length=x,n.spotShadowMap.length=x,n.directionalShadowMatrix.length=g,n.pointShadowMatrix.length=y,n.spotLightMatrix.length=x+T-w,n.spotLightMap.length=T,n.numSpotLightShadowsWithMaps=w,n.numLightProbes=A,C.directionalLength=m,C.pointLength=_,C.spotLength=v,C.rectAreaLength=p,C.hemiLength=f,C.numDirectionalShadows=g,C.numPointShadows=y,C.numSpotShadows=x,C.numSpotMaps=T,C.numLightProbes=A,n.version=ag++)}function l(c,h){let d=0,u=0,m=0,_=0,v=0;const p=h.matrixWorldInverse;for(let f=0,g=c.length;f<g;f++){const y=c[f];if(y.isDirectionalLight){const x=n.directional[d];x.direction.setFromMatrixPosition(y.matrixWorld),i.setFromMatrixPosition(y.target.matrixWorld),x.direction.sub(i),x.direction.transformDirection(p),d++}else if(y.isSpotLight){const x=n.spot[m];x.position.setFromMatrixPosition(y.matrixWorld),x.position.applyMatrix4(p),x.direction.setFromMatrixPosition(y.matrixWorld),i.setFromMatrixPosition(y.target.matrixWorld),x.direction.sub(i),x.direction.transformDirection(p),m++}else if(y.isRectAreaLight){const x=n.rectArea[_];x.position.setFromMatrixPosition(y.matrixWorld),x.position.applyMatrix4(p),a.identity(),r.copy(y.matrixWorld),r.premultiply(p),a.extractRotation(r),x.halfWidth.set(y.width*.5,0,0),x.halfHeight.set(0,y.height*.5,0),x.halfWidth.applyMatrix4(a),x.halfHeight.applyMatrix4(a),_++}else if(y.isPointLight){const x=n.point[u];x.position.setFromMatrixPosition(y.matrixWorld),x.position.applyMatrix4(p),u++}else if(y.isHemisphereLight){const x=n.hemi[v];x.direction.setFromMatrixPosition(y.matrixWorld),x.direction.transformDirection(p),v++}}}return{setup:o,setupView:l,state:n}}function Dl(s){const e=new lg(s),t=[],n=[];function i(h){c.camera=h,t.length=0,n.length=0}function r(h){t.push(h)}function a(h){n.push(h)}function o(){e.setup(t)}function l(h){e.setupView(t,h)}const c={lightsArray:t,shadowsArray:n,camera:null,lights:e,transmissionRenderTarget:{}};return{init:i,state:c,setupLights:o,setupLightsView:l,pushLight:r,pushShadow:a}}function cg(s){let e=new WeakMap;function t(i,r=0){const a=e.get(i);let o;return a===void 0?(o=new Dl(s),e.set(i,[o])):r>=a.length?(o=new Dl(s),a.push(o)):o=a[r],o}function n(){e=new WeakMap}return{get:t,dispose:n}}const hg=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,dg=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
#include <packing>
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = unpackRGBATo2Half( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ) );
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = unpackRGBAToDepth( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ) );
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( squared_mean - mean * mean );
	gl_FragColor = pack2HalfToRGBA( vec2( mean, std_dev ) );
}`;function ug(s,e,t){let n=new io;const i=new De,r=new De,a=new dt,o=new Dd({depthPacking:Wh}),l=new Id,c={},h=t.maxTextureSize,d={[Dn]:At,[At]:Dn,[Lt]:Lt},u=new In({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new De},radius:{value:4}},vertexShader:hg,fragmentShader:dg}),m=u.clone();m.defines.HORIZONTAL_PASS=1;const _=new bt;_.setAttribute("position",new Qt(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));const v=new we(_,u),p=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=ec;let f=this.type;this.render=function(w,A,C){if(p.enabled===!1||p.autoUpdate===!1&&p.needsUpdate===!1||w.length===0)return;const E=s.getRenderTarget(),M=s.getActiveCubeFace(),P=s.getActiveMipmapLevel(),B=s.state;B.setBlending(Rn),B.buffers.color.setClear(1,1,1,1),B.buffers.depth.setTest(!0),B.setScissorTest(!1);const z=f!==fn&&this.type===fn,X=f===fn&&this.type!==fn;for(let Y=0,W=w.length;Y<W;Y++){const Z=w[Y],V=Z.shadow;if(V===void 0){console.warn("THREE.WebGLShadowMap:",Z,"has no shadow.");continue}if(V.autoUpdate===!1&&V.needsUpdate===!1)continue;i.copy(V.mapSize);const te=V.getFrameExtents();if(i.multiply(te),r.copy(V.mapSize),(i.x>h||i.y>h)&&(i.x>h&&(r.x=Math.floor(h/te.x),i.x=r.x*te.x,V.mapSize.x=r.x),i.y>h&&(r.y=Math.floor(h/te.y),i.y=r.y*te.y,V.mapSize.y=r.y)),V.map===null||z===!0||X===!0){const be=this.type!==fn?{minFilter:Jt,magFilter:Jt}:{};V.map!==null&&V.map.dispose(),V.map=new ti(i.x,i.y,be),V.map.texture.name=Z.name+".shadowMap",V.camera.updateProjectionMatrix()}s.setRenderTarget(V.map),s.clear();const ue=V.getViewportCount();for(let be=0;be<ue;be++){const Ue=V.getViewport(be);a.set(r.x*Ue.x,r.y*Ue.y,r.x*Ue.z,r.y*Ue.w),B.viewport(a),V.updateMatrices(Z,be),n=V.getFrustum(),x(A,C,V.camera,Z,this.type)}V.isPointLightShadow!==!0&&this.type===fn&&g(V,C),V.needsUpdate=!1}f=this.type,p.needsUpdate=!1,s.setRenderTarget(E,M,P)};function g(w,A){const C=e.update(v);u.defines.VSM_SAMPLES!==w.blurSamples&&(u.defines.VSM_SAMPLES=w.blurSamples,m.defines.VSM_SAMPLES=w.blurSamples,u.needsUpdate=!0,m.needsUpdate=!0),w.mapPass===null&&(w.mapPass=new ti(i.x,i.y)),u.uniforms.shadow_pass.value=w.map.texture,u.uniforms.resolution.value=w.mapSize,u.uniforms.radius.value=w.radius,s.setRenderTarget(w.mapPass),s.clear(),s.renderBufferDirect(A,null,C,u,v,null),m.uniforms.shadow_pass.value=w.mapPass.texture,m.uniforms.resolution.value=w.mapSize,m.uniforms.radius.value=w.radius,s.setRenderTarget(w.map),s.clear(),s.renderBufferDirect(A,null,C,m,v,null)}function y(w,A,C,E){let M=null;const P=C.isPointLight===!0?w.customDistanceMaterial:w.customDepthMaterial;if(P!==void 0)M=P;else if(M=C.isPointLight===!0?l:o,s.localClippingEnabled&&A.clipShadows===!0&&Array.isArray(A.clippingPlanes)&&A.clippingPlanes.length!==0||A.displacementMap&&A.displacementScale!==0||A.alphaMap&&A.alphaTest>0||A.map&&A.alphaTest>0){const B=M.uuid,z=A.uuid;let X=c[B];X===void 0&&(X={},c[B]=X);let Y=X[z];Y===void 0&&(Y=M.clone(),X[z]=Y,A.addEventListener("dispose",T)),M=Y}if(M.visible=A.visible,M.wireframe=A.wireframe,E===fn?M.side=A.shadowSide!==null?A.shadowSide:A.side:M.side=A.shadowSide!==null?A.shadowSide:d[A.side],M.alphaMap=A.alphaMap,M.alphaTest=A.alphaTest,M.map=A.map,M.clipShadows=A.clipShadows,M.clippingPlanes=A.clippingPlanes,M.clipIntersection=A.clipIntersection,M.displacementMap=A.displacementMap,M.displacementScale=A.displacementScale,M.displacementBias=A.displacementBias,M.wireframeLinewidth=A.wireframeLinewidth,M.linewidth=A.linewidth,C.isPointLight===!0&&M.isMeshDistanceMaterial===!0){const B=s.properties.get(M);B.light=C}return M}function x(w,A,C,E,M){if(w.visible===!1)return;if(w.layers.test(A.layers)&&(w.isMesh||w.isLine||w.isPoints)&&(w.castShadow||w.receiveShadow&&M===fn)&&(!w.frustumCulled||n.intersectsObject(w))){w.modelViewMatrix.multiplyMatrices(C.matrixWorldInverse,w.matrixWorld);const z=e.update(w),X=w.material;if(Array.isArray(X)){const Y=z.groups;for(let W=0,Z=Y.length;W<Z;W++){const V=Y[W],te=X[V.materialIndex];if(te&&te.visible){const ue=y(w,te,E,M);w.onBeforeShadow(s,w,A,C,z,ue,V),s.renderBufferDirect(C,null,z,ue,w,V),w.onAfterShadow(s,w,A,C,z,ue,V)}}}else if(X.visible){const Y=y(w,X,E,M);w.onBeforeShadow(s,w,A,C,z,Y,null),s.renderBufferDirect(C,null,z,Y,w,null),w.onAfterShadow(s,w,A,C,z,Y,null)}}const B=w.children;for(let z=0,X=B.length;z<X;z++)x(B[z],A,C,E,M)}function T(w){w.target.removeEventListener("dispose",T);for(const C in c){const E=c[C],M=w.target.uuid;M in E&&(E[M].dispose(),delete E[M])}}}const fg={[Zr]:Kr,[Jr]:ta,[Qr]:na,[Ai]:ea,[Kr]:Zr,[ta]:Jr,[na]:Qr,[ea]:Ai};function pg(s,e){function t(){let D=!1;const ae=new dt;let G=null;const j=new dt(0,0,0,0);return{setMask:function(de){G!==de&&!D&&(s.colorMask(de,de,de,de),G=de)},setLocked:function(de){D=de},setClear:function(de,ce,Fe,ct,Et){Et===!0&&(de*=ct,ce*=ct,Fe*=ct),ae.set(de,ce,Fe,ct),j.equals(ae)===!1&&(s.clearColor(de,ce,Fe,ct),j.copy(ae))},reset:function(){D=!1,G=null,j.set(-1,0,0,0)}}}function n(){let D=!1,ae=!1,G=null,j=null,de=null;return{setReversed:function(ce){if(ae!==ce){const Fe=e.get("EXT_clip_control");ae?Fe.clipControlEXT(Fe.LOWER_LEFT_EXT,Fe.ZERO_TO_ONE_EXT):Fe.clipControlEXT(Fe.LOWER_LEFT_EXT,Fe.NEGATIVE_ONE_TO_ONE_EXT);const ct=de;de=null,this.setClear(ct)}ae=ce},getReversed:function(){return ae},setTest:function(ce){ce?ie(s.DEPTH_TEST):le(s.DEPTH_TEST)},setMask:function(ce){G!==ce&&!D&&(s.depthMask(ce),G=ce)},setFunc:function(ce){if(ae&&(ce=fg[ce]),j!==ce){switch(ce){case Zr:s.depthFunc(s.NEVER);break;case Kr:s.depthFunc(s.ALWAYS);break;case Jr:s.depthFunc(s.LESS);break;case Ai:s.depthFunc(s.LEQUAL);break;case Qr:s.depthFunc(s.EQUAL);break;case ea:s.depthFunc(s.GEQUAL);break;case ta:s.depthFunc(s.GREATER);break;case na:s.depthFunc(s.NOTEQUAL);break;default:s.depthFunc(s.LEQUAL)}j=ce}},setLocked:function(ce){D=ce},setClear:function(ce){de!==ce&&(ae&&(ce=1-ce),s.clearDepth(ce),de=ce)},reset:function(){D=!1,G=null,j=null,de=null,ae=!1}}}function i(){let D=!1,ae=null,G=null,j=null,de=null,ce=null,Fe=null,ct=null,Et=null;return{setTest:function(Qe){D||(Qe?ie(s.STENCIL_TEST):le(s.STENCIL_TEST))},setMask:function(Qe){ae!==Qe&&!D&&(s.stencilMask(Qe),ae=Qe)},setFunc:function(Qe,Xt,an){(G!==Qe||j!==Xt||de!==an)&&(s.stencilFunc(Qe,Xt,an),G=Qe,j=Xt,de=an)},setOp:function(Qe,Xt,an){(ce!==Qe||Fe!==Xt||ct!==an)&&(s.stencilOp(Qe,Xt,an),ce=Qe,Fe=Xt,ct=an)},setLocked:function(Qe){D=Qe},setClear:function(Qe){Et!==Qe&&(s.clearStencil(Qe),Et=Qe)},reset:function(){D=!1,ae=null,G=null,j=null,de=null,ce=null,Fe=null,ct=null,Et=null}}}const r=new t,a=new n,o=new i,l=new WeakMap,c=new WeakMap;let h={},d={},u=new WeakMap,m=[],_=null,v=!1,p=null,f=null,g=null,y=null,x=null,T=null,w=null,A=new ke(0,0,0),C=0,E=!1,M=null,P=null,B=null,z=null,X=null;const Y=s.getParameter(s.MAX_COMBINED_TEXTURE_IMAGE_UNITS);let W=!1,Z=0;const V=s.getParameter(s.VERSION);V.indexOf("WebGL")!==-1?(Z=parseFloat(/^WebGL (\d)/.exec(V)[1]),W=Z>=1):V.indexOf("OpenGL ES")!==-1&&(Z=parseFloat(/^OpenGL ES (\d)/.exec(V)[1]),W=Z>=2);let te=null,ue={};const be=s.getParameter(s.SCISSOR_BOX),Ue=s.getParameter(s.VIEWPORT),je=new dt().fromArray(be),q=new dt().fromArray(Ue);function ee(D,ae,G,j){const de=new Uint8Array(4),ce=s.createTexture();s.bindTexture(D,ce),s.texParameteri(D,s.TEXTURE_MIN_FILTER,s.NEAREST),s.texParameteri(D,s.TEXTURE_MAG_FILTER,s.NEAREST);for(let Fe=0;Fe<G;Fe++)D===s.TEXTURE_3D||D===s.TEXTURE_2D_ARRAY?s.texImage3D(ae,0,s.RGBA,1,1,j,0,s.RGBA,s.UNSIGNED_BYTE,de):s.texImage2D(ae+Fe,0,s.RGBA,1,1,0,s.RGBA,s.UNSIGNED_BYTE,de);return ce}const ye={};ye[s.TEXTURE_2D]=ee(s.TEXTURE_2D,s.TEXTURE_2D,1),ye[s.TEXTURE_CUBE_MAP]=ee(s.TEXTURE_CUBE_MAP,s.TEXTURE_CUBE_MAP_POSITIVE_X,6),ye[s.TEXTURE_2D_ARRAY]=ee(s.TEXTURE_2D_ARRAY,s.TEXTURE_2D_ARRAY,1,1),ye[s.TEXTURE_3D]=ee(s.TEXTURE_3D,s.TEXTURE_3D,1,1),r.setClear(0,0,0,1),a.setClear(1),o.setClear(0),ie(s.DEPTH_TEST),a.setFunc(Ai),he(!1),Ce(To),ie(s.CULL_FACE),L(Rn);function ie(D){h[D]!==!0&&(s.enable(D),h[D]=!0)}function le(D){h[D]!==!1&&(s.disable(D),h[D]=!1)}function Ae(D,ae){return d[D]!==ae?(s.bindFramebuffer(D,ae),d[D]=ae,D===s.DRAW_FRAMEBUFFER&&(d[s.FRAMEBUFFER]=ae),D===s.FRAMEBUFFER&&(d[s.DRAW_FRAMEBUFFER]=ae),!0):!1}function ze(D,ae){let G=m,j=!1;if(D){G=u.get(ae),G===void 0&&(G=[],u.set(ae,G));const de=D.textures;if(G.length!==de.length||G[0]!==s.COLOR_ATTACHMENT0){for(let ce=0,Fe=de.length;ce<Fe;ce++)G[ce]=s.COLOR_ATTACHMENT0+ce;G.length=de.length,j=!0}}else G[0]!==s.BACK&&(G[0]=s.BACK,j=!0);j&&s.drawBuffers(G)}function st(D){return _!==D?(s.useProgram(D),_=D,!0):!1}const Ge={[Yn]:s.FUNC_ADD,[_h]:s.FUNC_SUBTRACT,[vh]:s.FUNC_REVERSE_SUBTRACT};Ge[yh]=s.MIN,Ge[xh]=s.MAX;const lt={[Mh]:s.ZERO,[Sh]:s.ONE,[bh]:s.SRC_COLOR,[Yr]:s.SRC_ALPHA,[Ch]:s.SRC_ALPHA_SATURATE,[Ah]:s.DST_COLOR,[wh]:s.DST_ALPHA,[Eh]:s.ONE_MINUS_SRC_COLOR,[jr]:s.ONE_MINUS_SRC_ALPHA,[Rh]:s.ONE_MINUS_DST_COLOR,[Th]:s.ONE_MINUS_DST_ALPHA,[Ph]:s.CONSTANT_COLOR,[Lh]:s.ONE_MINUS_CONSTANT_COLOR,[Dh]:s.CONSTANT_ALPHA,[Ih]:s.ONE_MINUS_CONSTANT_ALPHA};function L(D,ae,G,j,de,ce,Fe,ct,Et,Qe){if(D===Rn){v===!0&&(le(s.BLEND),v=!1);return}if(v===!1&&(ie(s.BLEND),v=!0),D!==gh){if(D!==p||Qe!==E){if((f!==Yn||x!==Yn)&&(s.blendEquation(s.FUNC_ADD),f=Yn,x=Yn),Qe)switch(D){case Ei:s.blendFuncSeparate(s.ONE,s.ONE_MINUS_SRC_ALPHA,s.ONE,s.ONE_MINUS_SRC_ALPHA);break;case Ao:s.blendFunc(s.ONE,s.ONE);break;case Ro:s.blendFuncSeparate(s.ZERO,s.ONE_MINUS_SRC_COLOR,s.ZERO,s.ONE);break;case Co:s.blendFuncSeparate(s.ZERO,s.SRC_COLOR,s.ZERO,s.SRC_ALPHA);break;default:console.error("THREE.WebGLState: Invalid blending: ",D);break}else switch(D){case Ei:s.blendFuncSeparate(s.SRC_ALPHA,s.ONE_MINUS_SRC_ALPHA,s.ONE,s.ONE_MINUS_SRC_ALPHA);break;case Ao:s.blendFunc(s.SRC_ALPHA,s.ONE);break;case Ro:s.blendFuncSeparate(s.ZERO,s.ONE_MINUS_SRC_COLOR,s.ZERO,s.ONE);break;case Co:s.blendFunc(s.ZERO,s.SRC_COLOR);break;default:console.error("THREE.WebGLState: Invalid blending: ",D);break}g=null,y=null,T=null,w=null,A.set(0,0,0),C=0,p=D,E=Qe}return}de=de||ae,ce=ce||G,Fe=Fe||j,(ae!==f||de!==x)&&(s.blendEquationSeparate(Ge[ae],Ge[de]),f=ae,x=de),(G!==g||j!==y||ce!==T||Fe!==w)&&(s.blendFuncSeparate(lt[G],lt[j],lt[ce],lt[Fe]),g=G,y=j,T=ce,w=Fe),(ct.equals(A)===!1||Et!==C)&&(s.blendColor(ct.r,ct.g,ct.b,Et),A.copy(ct),C=Et),p=D,E=!1}function se(D,ae){D.side===Lt?le(s.CULL_FACE):ie(s.CULL_FACE);let G=D.side===At;ae&&(G=!G),he(G),D.blending===Ei&&D.transparent===!1?L(Rn):L(D.blending,D.blendEquation,D.blendSrc,D.blendDst,D.blendEquationAlpha,D.blendSrcAlpha,D.blendDstAlpha,D.blendColor,D.blendAlpha,D.premultipliedAlpha),a.setFunc(D.depthFunc),a.setTest(D.depthTest),a.setMask(D.depthWrite),r.setMask(D.colorWrite);const j=D.stencilWrite;o.setTest(j),j&&(o.setMask(D.stencilWriteMask),o.setFunc(D.stencilFunc,D.stencilRef,D.stencilFuncMask),o.setOp(D.stencilFail,D.stencilZFail,D.stencilZPass)),Ie(D.polygonOffset,D.polygonOffsetFactor,D.polygonOffsetUnits),D.alphaToCoverage===!0?ie(s.SAMPLE_ALPHA_TO_COVERAGE):le(s.SAMPLE_ALPHA_TO_COVERAGE)}function he(D){M!==D&&(D?s.frontFace(s.CW):s.frontFace(s.CCW),M=D)}function Ce(D){D!==ph?(ie(s.CULL_FACE),D!==P&&(D===To?s.cullFace(s.BACK):D===mh?s.cullFace(s.FRONT):s.cullFace(s.FRONT_AND_BACK))):le(s.CULL_FACE),P=D}function xe(D){D!==B&&(W&&s.lineWidth(D),B=D)}function Ie(D,ae,G){D?(ie(s.POLYGON_OFFSET_FILL),(z!==ae||X!==G)&&(s.polygonOffset(ae,G),z=ae,X=G)):le(s.POLYGON_OFFSET_FILL)}function ge(D){D?ie(s.SCISSOR_TEST):le(s.SCISSOR_TEST)}function R(D){D===void 0&&(D=s.TEXTURE0+Y-1),te!==D&&(s.activeTexture(D),te=D)}function S(D,ae,G){G===void 0&&(te===null?G=s.TEXTURE0+Y-1:G=te);let j=ue[G];j===void 0&&(j={type:void 0,texture:void 0},ue[G]=j),(j.type!==D||j.texture!==ae)&&(te!==G&&(s.activeTexture(G),te=G),s.bindTexture(D,ae||ye[D]),j.type=D,j.texture=ae)}function N(){const D=ue[te];D!==void 0&&D.type!==void 0&&(s.bindTexture(D.type,null),D.type=void 0,D.texture=void 0)}function $(){try{s.compressedTexImage2D.apply(s,arguments)}catch(D){console.error("THREE.WebGLState:",D)}}function K(){try{s.compressedTexImage3D.apply(s,arguments)}catch(D){console.error("THREE.WebGLState:",D)}}function k(){try{s.texSubImage2D.apply(s,arguments)}catch(D){console.error("THREE.WebGLState:",D)}}function Se(){try{s.texSubImage3D.apply(s,arguments)}catch(D){console.error("THREE.WebGLState:",D)}}function re(){try{s.compressedTexSubImage2D.apply(s,arguments)}catch(D){console.error("THREE.WebGLState:",D)}}function pe(){try{s.compressedTexSubImage3D.apply(s,arguments)}catch(D){console.error("THREE.WebGLState:",D)}}function He(){try{s.texStorage2D.apply(s,arguments)}catch(D){console.error("THREE.WebGLState:",D)}}function Q(){try{s.texStorage3D.apply(s,arguments)}catch(D){console.error("THREE.WebGLState:",D)}}function fe(){try{s.texImage2D.apply(s,arguments)}catch(D){console.error("THREE.WebGLState:",D)}}function Ee(){try{s.texImage3D.apply(s,arguments)}catch(D){console.error("THREE.WebGLState:",D)}}function Me(D){je.equals(D)===!1&&(s.scissor(D.x,D.y,D.z,D.w),je.copy(D))}function _e(D){q.equals(D)===!1&&(s.viewport(D.x,D.y,D.z,D.w),q.copy(D))}function Ve(D,ae){let G=c.get(ae);G===void 0&&(G=new WeakMap,c.set(ae,G));let j=G.get(D);j===void 0&&(j=s.getUniformBlockIndex(ae,D.name),G.set(D,j))}function Oe(D,ae){const j=c.get(ae).get(D);l.get(ae)!==j&&(s.uniformBlockBinding(ae,j,D.__bindingPointIndex),l.set(ae,j))}function nt(){s.disable(s.BLEND),s.disable(s.CULL_FACE),s.disable(s.DEPTH_TEST),s.disable(s.POLYGON_OFFSET_FILL),s.disable(s.SCISSOR_TEST),s.disable(s.STENCIL_TEST),s.disable(s.SAMPLE_ALPHA_TO_COVERAGE),s.blendEquation(s.FUNC_ADD),s.blendFunc(s.ONE,s.ZERO),s.blendFuncSeparate(s.ONE,s.ZERO,s.ONE,s.ZERO),s.blendColor(0,0,0,0),s.colorMask(!0,!0,!0,!0),s.clearColor(0,0,0,0),s.depthMask(!0),s.depthFunc(s.LESS),a.setReversed(!1),s.clearDepth(1),s.stencilMask(4294967295),s.stencilFunc(s.ALWAYS,0,4294967295),s.stencilOp(s.KEEP,s.KEEP,s.KEEP),s.clearStencil(0),s.cullFace(s.BACK),s.frontFace(s.CCW),s.polygonOffset(0,0),s.activeTexture(s.TEXTURE0),s.bindFramebuffer(s.FRAMEBUFFER,null),s.bindFramebuffer(s.DRAW_FRAMEBUFFER,null),s.bindFramebuffer(s.READ_FRAMEBUFFER,null),s.useProgram(null),s.lineWidth(1),s.scissor(0,0,s.canvas.width,s.canvas.height),s.viewport(0,0,s.canvas.width,s.canvas.height),h={},te=null,ue={},d={},u=new WeakMap,m=[],_=null,v=!1,p=null,f=null,g=null,y=null,x=null,T=null,w=null,A=new ke(0,0,0),C=0,E=!1,M=null,P=null,B=null,z=null,X=null,je.set(0,0,s.canvas.width,s.canvas.height),q.set(0,0,s.canvas.width,s.canvas.height),r.reset(),a.reset(),o.reset()}return{buffers:{color:r,depth:a,stencil:o},enable:ie,disable:le,bindFramebuffer:Ae,drawBuffers:ze,useProgram:st,setBlending:L,setMaterial:se,setFlipSided:he,setCullFace:Ce,setLineWidth:xe,setPolygonOffset:Ie,setScissorTest:ge,activeTexture:R,bindTexture:S,unbindTexture:N,compressedTexImage2D:$,compressedTexImage3D:K,texImage2D:fe,texImage3D:Ee,updateUBOMapping:Ve,uniformBlockBinding:Oe,texStorage2D:He,texStorage3D:Q,texSubImage2D:k,texSubImage3D:Se,compressedTexSubImage2D:re,compressedTexSubImage3D:pe,scissor:Me,viewport:_e,reset:nt}}function mg(s,e,t,n,i,r,a){const o=e.has("WEBGL_multisampled_render_to_texture")?e.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new De,h=new WeakMap;let d;const u=new WeakMap;let m=!1;try{m=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function _(R,S){return m?new OffscreenCanvas(R,S):Ks("canvas")}function v(R,S,N){let $=1;const K=ge(R);if((K.width>N||K.height>N)&&($=N/Math.max(K.width,K.height)),$<1)if(typeof HTMLImageElement<"u"&&R instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&R instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&R instanceof ImageBitmap||typeof VideoFrame<"u"&&R instanceof VideoFrame){const k=Math.floor($*K.width),Se=Math.floor($*K.height);d===void 0&&(d=_(k,Se));const re=S?_(k,Se):d;return re.width=k,re.height=Se,re.getContext("2d").drawImage(R,0,0,k,Se),console.warn("THREE.WebGLRenderer: Texture has been resized from ("+K.width+"x"+K.height+") to ("+k+"x"+Se+")."),re}else return"data"in R&&console.warn("THREE.WebGLRenderer: Image in DataTexture is too big ("+K.width+"x"+K.height+")."),R;return R}function p(R){return R.generateMipmaps}function f(R){s.generateMipmap(R)}function g(R){return R.isWebGLCubeRenderTarget?s.TEXTURE_CUBE_MAP:R.isWebGL3DRenderTarget?s.TEXTURE_3D:R.isWebGLArrayRenderTarget||R.isCompressedArrayTexture?s.TEXTURE_2D_ARRAY:s.TEXTURE_2D}function y(R,S,N,$,K=!1){if(R!==null){if(s[R]!==void 0)return s[R];console.warn("THREE.WebGLRenderer: Attempt to use non-existing WebGL internal format '"+R+"'")}let k=S;if(S===s.RED&&(N===s.FLOAT&&(k=s.R32F),N===s.HALF_FLOAT&&(k=s.R16F),N===s.UNSIGNED_BYTE&&(k=s.R8)),S===s.RED_INTEGER&&(N===s.UNSIGNED_BYTE&&(k=s.R8UI),N===s.UNSIGNED_SHORT&&(k=s.R16UI),N===s.UNSIGNED_INT&&(k=s.R32UI),N===s.BYTE&&(k=s.R8I),N===s.SHORT&&(k=s.R16I),N===s.INT&&(k=s.R32I)),S===s.RG&&(N===s.FLOAT&&(k=s.RG32F),N===s.HALF_FLOAT&&(k=s.RG16F),N===s.UNSIGNED_BYTE&&(k=s.RG8)),S===s.RG_INTEGER&&(N===s.UNSIGNED_BYTE&&(k=s.RG8UI),N===s.UNSIGNED_SHORT&&(k=s.RG16UI),N===s.UNSIGNED_INT&&(k=s.RG32UI),N===s.BYTE&&(k=s.RG8I),N===s.SHORT&&(k=s.RG16I),N===s.INT&&(k=s.RG32I)),S===s.RGB_INTEGER&&(N===s.UNSIGNED_BYTE&&(k=s.RGB8UI),N===s.UNSIGNED_SHORT&&(k=s.RGB16UI),N===s.UNSIGNED_INT&&(k=s.RGB32UI),N===s.BYTE&&(k=s.RGB8I),N===s.SHORT&&(k=s.RGB16I),N===s.INT&&(k=s.RGB32I)),S===s.RGBA_INTEGER&&(N===s.UNSIGNED_BYTE&&(k=s.RGBA8UI),N===s.UNSIGNED_SHORT&&(k=s.RGBA16UI),N===s.UNSIGNED_INT&&(k=s.RGBA32UI),N===s.BYTE&&(k=s.RGBA8I),N===s.SHORT&&(k=s.RGBA16I),N===s.INT&&(k=s.RGBA32I)),S===s.RGB&&N===s.UNSIGNED_INT_5_9_9_9_REV&&(k=s.RGB9_E5),S===s.RGBA){const Se=K?js:Ye.getTransfer($);N===s.FLOAT&&(k=s.RGBA32F),N===s.HALF_FLOAT&&(k=s.RGBA16F),N===s.UNSIGNED_BYTE&&(k=Se===et?s.SRGB8_ALPHA8:s.RGBA8),N===s.UNSIGNED_SHORT_4_4_4_4&&(k=s.RGBA4),N===s.UNSIGNED_SHORT_5_5_5_1&&(k=s.RGB5_A1)}return(k===s.R16F||k===s.R32F||k===s.RG16F||k===s.RG32F||k===s.RGBA16F||k===s.RGBA32F)&&e.get("EXT_color_buffer_float"),k}function x(R,S){let N;return R?S===null||S===ei||S===Pi?N=s.DEPTH24_STENCIL8:S===pn?N=s.DEPTH32F_STENCIL8:S===Qi&&(N=s.DEPTH24_STENCIL8,console.warn("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):S===null||S===ei||S===Pi?N=s.DEPTH_COMPONENT24:S===pn?N=s.DEPTH_COMPONENT32F:S===Qi&&(N=s.DEPTH_COMPONENT16),N}function T(R,S){return p(R)===!0||R.isFramebufferTexture&&R.minFilter!==Jt&&R.minFilter!==rn?Math.log2(Math.max(S.width,S.height))+1:R.mipmaps!==void 0&&R.mipmaps.length>0?R.mipmaps.length:R.isCompressedTexture&&Array.isArray(R.image)?S.mipmaps.length:1}function w(R){const S=R.target;S.removeEventListener("dispose",w),C(S),S.isVideoTexture&&h.delete(S)}function A(R){const S=R.target;S.removeEventListener("dispose",A),M(S)}function C(R){const S=n.get(R);if(S.__webglInit===void 0)return;const N=R.source,$=u.get(N);if($){const K=$[S.__cacheKey];K.usedTimes--,K.usedTimes===0&&E(R),Object.keys($).length===0&&u.delete(N)}n.remove(R)}function E(R){const S=n.get(R);s.deleteTexture(S.__webglTexture);const N=R.source,$=u.get(N);delete $[S.__cacheKey],a.memory.textures--}function M(R){const S=n.get(R);if(R.depthTexture&&(R.depthTexture.dispose(),n.remove(R.depthTexture)),R.isWebGLCubeRenderTarget)for(let $=0;$<6;$++){if(Array.isArray(S.__webglFramebuffer[$]))for(let K=0;K<S.__webglFramebuffer[$].length;K++)s.deleteFramebuffer(S.__webglFramebuffer[$][K]);else s.deleteFramebuffer(S.__webglFramebuffer[$]);S.__webglDepthbuffer&&s.deleteRenderbuffer(S.__webglDepthbuffer[$])}else{if(Array.isArray(S.__webglFramebuffer))for(let $=0;$<S.__webglFramebuffer.length;$++)s.deleteFramebuffer(S.__webglFramebuffer[$]);else s.deleteFramebuffer(S.__webglFramebuffer);if(S.__webglDepthbuffer&&s.deleteRenderbuffer(S.__webglDepthbuffer),S.__webglMultisampledFramebuffer&&s.deleteFramebuffer(S.__webglMultisampledFramebuffer),S.__webglColorRenderbuffer)for(let $=0;$<S.__webglColorRenderbuffer.length;$++)S.__webglColorRenderbuffer[$]&&s.deleteRenderbuffer(S.__webglColorRenderbuffer[$]);S.__webglDepthRenderbuffer&&s.deleteRenderbuffer(S.__webglDepthRenderbuffer)}const N=R.textures;for(let $=0,K=N.length;$<K;$++){const k=n.get(N[$]);k.__webglTexture&&(s.deleteTexture(k.__webglTexture),a.memory.textures--),n.remove(N[$])}n.remove(R)}let P=0;function B(){P=0}function z(){const R=P;return R>=i.maxTextures&&console.warn("THREE.WebGLTextures: Trying to use "+R+" texture units while this GPU supports only "+i.maxTextures),P+=1,R}function X(R){const S=[];return S.push(R.wrapS),S.push(R.wrapT),S.push(R.wrapR||0),S.push(R.magFilter),S.push(R.minFilter),S.push(R.anisotropy),S.push(R.internalFormat),S.push(R.format),S.push(R.type),S.push(R.generateMipmaps),S.push(R.premultiplyAlpha),S.push(R.flipY),S.push(R.unpackAlignment),S.push(R.colorSpace),S.join()}function Y(R,S){const N=n.get(R);if(R.isVideoTexture&&xe(R),R.isRenderTargetTexture===!1&&R.version>0&&N.__version!==R.version){const $=R.image;if($===null)console.warn("THREE.WebGLRenderer: Texture marked for update but no image data found.");else if($.complete===!1)console.warn("THREE.WebGLRenderer: Texture marked for update but image is incomplete");else{q(N,R,S);return}}t.bindTexture(s.TEXTURE_2D,N.__webglTexture,s.TEXTURE0+S)}function W(R,S){const N=n.get(R);if(R.version>0&&N.__version!==R.version){q(N,R,S);return}t.bindTexture(s.TEXTURE_2D_ARRAY,N.__webglTexture,s.TEXTURE0+S)}function Z(R,S){const N=n.get(R);if(R.version>0&&N.__version!==R.version){q(N,R,S);return}t.bindTexture(s.TEXTURE_3D,N.__webglTexture,s.TEXTURE0+S)}function V(R,S){const N=n.get(R);if(R.version>0&&N.__version!==R.version){ee(N,R,S);return}t.bindTexture(s.TEXTURE_CUBE_MAP,N.__webglTexture,s.TEXTURE0+S)}const te={[Ji]:s.REPEAT,[Kn]:s.CLAMP_TO_EDGE,[ra]:s.MIRRORED_REPEAT},ue={[Jt]:s.NEAREST,[Vh]:s.NEAREST_MIPMAP_NEAREST,[ls]:s.NEAREST_MIPMAP_LINEAR,[rn]:s.LINEAR,[dr]:s.LINEAR_MIPMAP_NEAREST,[Jn]:s.LINEAR_MIPMAP_LINEAR},be={[qh]:s.NEVER,[Jh]:s.ALWAYS,[$h]:s.LESS,[pc]:s.LEQUAL,[Yh]:s.EQUAL,[Kh]:s.GEQUAL,[jh]:s.GREATER,[Zh]:s.NOTEQUAL};function Ue(R,S){if(S.type===pn&&e.has("OES_texture_float_linear")===!1&&(S.magFilter===rn||S.magFilter===dr||S.magFilter===ls||S.magFilter===Jn||S.minFilter===rn||S.minFilter===dr||S.minFilter===ls||S.minFilter===Jn)&&console.warn("THREE.WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),s.texParameteri(R,s.TEXTURE_WRAP_S,te[S.wrapS]),s.texParameteri(R,s.TEXTURE_WRAP_T,te[S.wrapT]),(R===s.TEXTURE_3D||R===s.TEXTURE_2D_ARRAY)&&s.texParameteri(R,s.TEXTURE_WRAP_R,te[S.wrapR]),s.texParameteri(R,s.TEXTURE_MAG_FILTER,ue[S.magFilter]),s.texParameteri(R,s.TEXTURE_MIN_FILTER,ue[S.minFilter]),S.compareFunction&&(s.texParameteri(R,s.TEXTURE_COMPARE_MODE,s.COMPARE_REF_TO_TEXTURE),s.texParameteri(R,s.TEXTURE_COMPARE_FUNC,be[S.compareFunction])),e.has("EXT_texture_filter_anisotropic")===!0){if(S.magFilter===Jt||S.minFilter!==ls&&S.minFilter!==Jn||S.type===pn&&e.has("OES_texture_float_linear")===!1)return;if(S.anisotropy>1||n.get(S).__currentAnisotropy){const N=e.get("EXT_texture_filter_anisotropic");s.texParameterf(R,N.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(S.anisotropy,i.getMaxAnisotropy())),n.get(S).__currentAnisotropy=S.anisotropy}}}function je(R,S){let N=!1;R.__webglInit===void 0&&(R.__webglInit=!0,S.addEventListener("dispose",w));const $=S.source;let K=u.get($);K===void 0&&(K={},u.set($,K));const k=X(S);if(k!==R.__cacheKey){K[k]===void 0&&(K[k]={texture:s.createTexture(),usedTimes:0},a.memory.textures++,N=!0),K[k].usedTimes++;const Se=K[R.__cacheKey];Se!==void 0&&(K[R.__cacheKey].usedTimes--,Se.usedTimes===0&&E(S)),R.__cacheKey=k,R.__webglTexture=K[k].texture}return N}function q(R,S,N){let $=s.TEXTURE_2D;(S.isDataArrayTexture||S.isCompressedArrayTexture)&&($=s.TEXTURE_2D_ARRAY),S.isData3DTexture&&($=s.TEXTURE_3D);const K=je(R,S),k=S.source;t.bindTexture($,R.__webglTexture,s.TEXTURE0+N);const Se=n.get(k);if(k.version!==Se.__version||K===!0){t.activeTexture(s.TEXTURE0+N);const re=Ye.getPrimaries(Ye.workingColorSpace),pe=S.colorSpace===An?null:Ye.getPrimaries(S.colorSpace),He=S.colorSpace===An||re===pe?s.NONE:s.BROWSER_DEFAULT_WEBGL;s.pixelStorei(s.UNPACK_FLIP_Y_WEBGL,S.flipY),s.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,S.premultiplyAlpha),s.pixelStorei(s.UNPACK_ALIGNMENT,S.unpackAlignment),s.pixelStorei(s.UNPACK_COLORSPACE_CONVERSION_WEBGL,He);let Q=v(S.image,!1,i.maxTextureSize);Q=Ie(S,Q);const fe=r.convert(S.format,S.colorSpace),Ee=r.convert(S.type);let Me=y(S.internalFormat,fe,Ee,S.colorSpace,S.isVideoTexture);Ue($,S);let _e;const Ve=S.mipmaps,Oe=S.isVideoTexture!==!0,nt=Se.__version===void 0||K===!0,D=k.dataReady,ae=T(S,Q);if(S.isDepthTexture)Me=x(S.format===Li,S.type),nt&&(Oe?t.texStorage2D(s.TEXTURE_2D,1,Me,Q.width,Q.height):t.texImage2D(s.TEXTURE_2D,0,Me,Q.width,Q.height,0,fe,Ee,null));else if(S.isDataTexture)if(Ve.length>0){Oe&&nt&&t.texStorage2D(s.TEXTURE_2D,ae,Me,Ve[0].width,Ve[0].height);for(let G=0,j=Ve.length;G<j;G++)_e=Ve[G],Oe?D&&t.texSubImage2D(s.TEXTURE_2D,G,0,0,_e.width,_e.height,fe,Ee,_e.data):t.texImage2D(s.TEXTURE_2D,G,Me,_e.width,_e.height,0,fe,Ee,_e.data);S.generateMipmaps=!1}else Oe?(nt&&t.texStorage2D(s.TEXTURE_2D,ae,Me,Q.width,Q.height),D&&t.texSubImage2D(s.TEXTURE_2D,0,0,0,Q.width,Q.height,fe,Ee,Q.data)):t.texImage2D(s.TEXTURE_2D,0,Me,Q.width,Q.height,0,fe,Ee,Q.data);else if(S.isCompressedTexture)if(S.isCompressedArrayTexture){Oe&&nt&&t.texStorage3D(s.TEXTURE_2D_ARRAY,ae,Me,Ve[0].width,Ve[0].height,Q.depth);for(let G=0,j=Ve.length;G<j;G++)if(_e=Ve[G],S.format!==Kt)if(fe!==null)if(Oe){if(D)if(S.layerUpdates.size>0){const de=ll(_e.width,_e.height,S.format,S.type);for(const ce of S.layerUpdates){const Fe=_e.data.subarray(ce*de/_e.data.BYTES_PER_ELEMENT,(ce+1)*de/_e.data.BYTES_PER_ELEMENT);t.compressedTexSubImage3D(s.TEXTURE_2D_ARRAY,G,0,0,ce,_e.width,_e.height,1,fe,Fe)}S.clearLayerUpdates()}else t.compressedTexSubImage3D(s.TEXTURE_2D_ARRAY,G,0,0,0,_e.width,_e.height,Q.depth,fe,_e.data)}else t.compressedTexImage3D(s.TEXTURE_2D_ARRAY,G,Me,_e.width,_e.height,Q.depth,0,_e.data,0,0);else console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else Oe?D&&t.texSubImage3D(s.TEXTURE_2D_ARRAY,G,0,0,0,_e.width,_e.height,Q.depth,fe,Ee,_e.data):t.texImage3D(s.TEXTURE_2D_ARRAY,G,Me,_e.width,_e.height,Q.depth,0,fe,Ee,_e.data)}else{Oe&&nt&&t.texStorage2D(s.TEXTURE_2D,ae,Me,Ve[0].width,Ve[0].height);for(let G=0,j=Ve.length;G<j;G++)_e=Ve[G],S.format!==Kt?fe!==null?Oe?D&&t.compressedTexSubImage2D(s.TEXTURE_2D,G,0,0,_e.width,_e.height,fe,_e.data):t.compressedTexImage2D(s.TEXTURE_2D,G,Me,_e.width,_e.height,0,_e.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):Oe?D&&t.texSubImage2D(s.TEXTURE_2D,G,0,0,_e.width,_e.height,fe,Ee,_e.data):t.texImage2D(s.TEXTURE_2D,G,Me,_e.width,_e.height,0,fe,Ee,_e.data)}else if(S.isDataArrayTexture)if(Oe){if(nt&&t.texStorage3D(s.TEXTURE_2D_ARRAY,ae,Me,Q.width,Q.height,Q.depth),D)if(S.layerUpdates.size>0){const G=ll(Q.width,Q.height,S.format,S.type);for(const j of S.layerUpdates){const de=Q.data.subarray(j*G/Q.data.BYTES_PER_ELEMENT,(j+1)*G/Q.data.BYTES_PER_ELEMENT);t.texSubImage3D(s.TEXTURE_2D_ARRAY,0,0,0,j,Q.width,Q.height,1,fe,Ee,de)}S.clearLayerUpdates()}else t.texSubImage3D(s.TEXTURE_2D_ARRAY,0,0,0,0,Q.width,Q.height,Q.depth,fe,Ee,Q.data)}else t.texImage3D(s.TEXTURE_2D_ARRAY,0,Me,Q.width,Q.height,Q.depth,0,fe,Ee,Q.data);else if(S.isData3DTexture)Oe?(nt&&t.texStorage3D(s.TEXTURE_3D,ae,Me,Q.width,Q.height,Q.depth),D&&t.texSubImage3D(s.TEXTURE_3D,0,0,0,0,Q.width,Q.height,Q.depth,fe,Ee,Q.data)):t.texImage3D(s.TEXTURE_3D,0,Me,Q.width,Q.height,Q.depth,0,fe,Ee,Q.data);else if(S.isFramebufferTexture){if(nt)if(Oe)t.texStorage2D(s.TEXTURE_2D,ae,Me,Q.width,Q.height);else{let G=Q.width,j=Q.height;for(let de=0;de<ae;de++)t.texImage2D(s.TEXTURE_2D,de,Me,G,j,0,fe,Ee,null),G>>=1,j>>=1}}else if(Ve.length>0){if(Oe&&nt){const G=ge(Ve[0]);t.texStorage2D(s.TEXTURE_2D,ae,Me,G.width,G.height)}for(let G=0,j=Ve.length;G<j;G++)_e=Ve[G],Oe?D&&t.texSubImage2D(s.TEXTURE_2D,G,0,0,fe,Ee,_e):t.texImage2D(s.TEXTURE_2D,G,Me,fe,Ee,_e);S.generateMipmaps=!1}else if(Oe){if(nt){const G=ge(Q);t.texStorage2D(s.TEXTURE_2D,ae,Me,G.width,G.height)}D&&t.texSubImage2D(s.TEXTURE_2D,0,0,0,fe,Ee,Q)}else t.texImage2D(s.TEXTURE_2D,0,Me,fe,Ee,Q);p(S)&&f($),Se.__version=k.version,S.onUpdate&&S.onUpdate(S)}R.__version=S.version}function ee(R,S,N){if(S.image.length!==6)return;const $=je(R,S),K=S.source;t.bindTexture(s.TEXTURE_CUBE_MAP,R.__webglTexture,s.TEXTURE0+N);const k=n.get(K);if(K.version!==k.__version||$===!0){t.activeTexture(s.TEXTURE0+N);const Se=Ye.getPrimaries(Ye.workingColorSpace),re=S.colorSpace===An?null:Ye.getPrimaries(S.colorSpace),pe=S.colorSpace===An||Se===re?s.NONE:s.BROWSER_DEFAULT_WEBGL;s.pixelStorei(s.UNPACK_FLIP_Y_WEBGL,S.flipY),s.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,S.premultiplyAlpha),s.pixelStorei(s.UNPACK_ALIGNMENT,S.unpackAlignment),s.pixelStorei(s.UNPACK_COLORSPACE_CONVERSION_WEBGL,pe);const He=S.isCompressedTexture||S.image[0].isCompressedTexture,Q=S.image[0]&&S.image[0].isDataTexture,fe=[];for(let j=0;j<6;j++)!He&&!Q?fe[j]=v(S.image[j],!0,i.maxCubemapSize):fe[j]=Q?S.image[j].image:S.image[j],fe[j]=Ie(S,fe[j]);const Ee=fe[0],Me=r.convert(S.format,S.colorSpace),_e=r.convert(S.type),Ve=y(S.internalFormat,Me,_e,S.colorSpace),Oe=S.isVideoTexture!==!0,nt=k.__version===void 0||$===!0,D=K.dataReady;let ae=T(S,Ee);Ue(s.TEXTURE_CUBE_MAP,S);let G;if(He){Oe&&nt&&t.texStorage2D(s.TEXTURE_CUBE_MAP,ae,Ve,Ee.width,Ee.height);for(let j=0;j<6;j++){G=fe[j].mipmaps;for(let de=0;de<G.length;de++){const ce=G[de];S.format!==Kt?Me!==null?Oe?D&&t.compressedTexSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+j,de,0,0,ce.width,ce.height,Me,ce.data):t.compressedTexImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+j,de,Ve,ce.width,ce.height,0,ce.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):Oe?D&&t.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+j,de,0,0,ce.width,ce.height,Me,_e,ce.data):t.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+j,de,Ve,ce.width,ce.height,0,Me,_e,ce.data)}}}else{if(G=S.mipmaps,Oe&&nt){G.length>0&&ae++;const j=ge(fe[0]);t.texStorage2D(s.TEXTURE_CUBE_MAP,ae,Ve,j.width,j.height)}for(let j=0;j<6;j++)if(Q){Oe?D&&t.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+j,0,0,0,fe[j].width,fe[j].height,Me,_e,fe[j].data):t.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+j,0,Ve,fe[j].width,fe[j].height,0,Me,_e,fe[j].data);for(let de=0;de<G.length;de++){const Fe=G[de].image[j].image;Oe?D&&t.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+j,de+1,0,0,Fe.width,Fe.height,Me,_e,Fe.data):t.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+j,de+1,Ve,Fe.width,Fe.height,0,Me,_e,Fe.data)}}else{Oe?D&&t.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+j,0,0,0,Me,_e,fe[j]):t.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+j,0,Ve,Me,_e,fe[j]);for(let de=0;de<G.length;de++){const ce=G[de];Oe?D&&t.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+j,de+1,0,0,Me,_e,ce.image[j]):t.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+j,de+1,Ve,Me,_e,ce.image[j])}}}p(S)&&f(s.TEXTURE_CUBE_MAP),k.__version=K.version,S.onUpdate&&S.onUpdate(S)}R.__version=S.version}function ye(R,S,N,$,K,k){const Se=r.convert(N.format,N.colorSpace),re=r.convert(N.type),pe=y(N.internalFormat,Se,re,N.colorSpace),He=n.get(S),Q=n.get(N);if(Q.__renderTarget=S,!He.__hasExternalTextures){const fe=Math.max(1,S.width>>k),Ee=Math.max(1,S.height>>k);K===s.TEXTURE_3D||K===s.TEXTURE_2D_ARRAY?t.texImage3D(K,k,pe,fe,Ee,S.depth,0,Se,re,null):t.texImage2D(K,k,pe,fe,Ee,0,Se,re,null)}t.bindFramebuffer(s.FRAMEBUFFER,R),Ce(S)?o.framebufferTexture2DMultisampleEXT(s.FRAMEBUFFER,$,K,Q.__webglTexture,0,he(S)):(K===s.TEXTURE_2D||K>=s.TEXTURE_CUBE_MAP_POSITIVE_X&&K<=s.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&s.framebufferTexture2D(s.FRAMEBUFFER,$,K,Q.__webglTexture,k),t.bindFramebuffer(s.FRAMEBUFFER,null)}function ie(R,S,N){if(s.bindRenderbuffer(s.RENDERBUFFER,R),S.depthBuffer){const $=S.depthTexture,K=$&&$.isDepthTexture?$.type:null,k=x(S.stencilBuffer,K),Se=S.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT,re=he(S);Ce(S)?o.renderbufferStorageMultisampleEXT(s.RENDERBUFFER,re,k,S.width,S.height):N?s.renderbufferStorageMultisample(s.RENDERBUFFER,re,k,S.width,S.height):s.renderbufferStorage(s.RENDERBUFFER,k,S.width,S.height),s.framebufferRenderbuffer(s.FRAMEBUFFER,Se,s.RENDERBUFFER,R)}else{const $=S.textures;for(let K=0;K<$.length;K++){const k=$[K],Se=r.convert(k.format,k.colorSpace),re=r.convert(k.type),pe=y(k.internalFormat,Se,re,k.colorSpace),He=he(S);N&&Ce(S)===!1?s.renderbufferStorageMultisample(s.RENDERBUFFER,He,pe,S.width,S.height):Ce(S)?o.renderbufferStorageMultisampleEXT(s.RENDERBUFFER,He,pe,S.width,S.height):s.renderbufferStorage(s.RENDERBUFFER,pe,S.width,S.height)}}s.bindRenderbuffer(s.RENDERBUFFER,null)}function le(R,S){if(S&&S.isWebGLCubeRenderTarget)throw new Error("Depth Texture with cube render targets is not supported");if(t.bindFramebuffer(s.FRAMEBUFFER,R),!(S.depthTexture&&S.depthTexture.isDepthTexture))throw new Error("renderTarget.depthTexture must be an instance of THREE.DepthTexture");const $=n.get(S.depthTexture);$.__renderTarget=S,(!$.__webglTexture||S.depthTexture.image.width!==S.width||S.depthTexture.image.height!==S.height)&&(S.depthTexture.image.width=S.width,S.depthTexture.image.height=S.height,S.depthTexture.needsUpdate=!0),Y(S.depthTexture,0);const K=$.__webglTexture,k=he(S);if(S.depthTexture.format===wi)Ce(S)?o.framebufferTexture2DMultisampleEXT(s.FRAMEBUFFER,s.DEPTH_ATTACHMENT,s.TEXTURE_2D,K,0,k):s.framebufferTexture2D(s.FRAMEBUFFER,s.DEPTH_ATTACHMENT,s.TEXTURE_2D,K,0);else if(S.depthTexture.format===Li)Ce(S)?o.framebufferTexture2DMultisampleEXT(s.FRAMEBUFFER,s.DEPTH_STENCIL_ATTACHMENT,s.TEXTURE_2D,K,0,k):s.framebufferTexture2D(s.FRAMEBUFFER,s.DEPTH_STENCIL_ATTACHMENT,s.TEXTURE_2D,K,0);else throw new Error("Unknown depthTexture format")}function Ae(R){const S=n.get(R),N=R.isWebGLCubeRenderTarget===!0;if(S.__boundDepthTexture!==R.depthTexture){const $=R.depthTexture;if(S.__depthDisposeCallback&&S.__depthDisposeCallback(),$){const K=()=>{delete S.__boundDepthTexture,delete S.__depthDisposeCallback,$.removeEventListener("dispose",K)};$.addEventListener("dispose",K),S.__depthDisposeCallback=K}S.__boundDepthTexture=$}if(R.depthTexture&&!S.__autoAllocateDepthBuffer){if(N)throw new Error("target.depthTexture not supported in Cube render targets");le(S.__webglFramebuffer,R)}else if(N){S.__webglDepthbuffer=[];for(let $=0;$<6;$++)if(t.bindFramebuffer(s.FRAMEBUFFER,S.__webglFramebuffer[$]),S.__webglDepthbuffer[$]===void 0)S.__webglDepthbuffer[$]=s.createRenderbuffer(),ie(S.__webglDepthbuffer[$],R,!1);else{const K=R.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT,k=S.__webglDepthbuffer[$];s.bindRenderbuffer(s.RENDERBUFFER,k),s.framebufferRenderbuffer(s.FRAMEBUFFER,K,s.RENDERBUFFER,k)}}else if(t.bindFramebuffer(s.FRAMEBUFFER,S.__webglFramebuffer),S.__webglDepthbuffer===void 0)S.__webglDepthbuffer=s.createRenderbuffer(),ie(S.__webglDepthbuffer,R,!1);else{const $=R.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT,K=S.__webglDepthbuffer;s.bindRenderbuffer(s.RENDERBUFFER,K),s.framebufferRenderbuffer(s.FRAMEBUFFER,$,s.RENDERBUFFER,K)}t.bindFramebuffer(s.FRAMEBUFFER,null)}function ze(R,S,N){const $=n.get(R);S!==void 0&&ye($.__webglFramebuffer,R,R.texture,s.COLOR_ATTACHMENT0,s.TEXTURE_2D,0),N!==void 0&&Ae(R)}function st(R){const S=R.texture,N=n.get(R),$=n.get(S);R.addEventListener("dispose",A);const K=R.textures,k=R.isWebGLCubeRenderTarget===!0,Se=K.length>1;if(Se||($.__webglTexture===void 0&&($.__webglTexture=s.createTexture()),$.__version=S.version,a.memory.textures++),k){N.__webglFramebuffer=[];for(let re=0;re<6;re++)if(S.mipmaps&&S.mipmaps.length>0){N.__webglFramebuffer[re]=[];for(let pe=0;pe<S.mipmaps.length;pe++)N.__webglFramebuffer[re][pe]=s.createFramebuffer()}else N.__webglFramebuffer[re]=s.createFramebuffer()}else{if(S.mipmaps&&S.mipmaps.length>0){N.__webglFramebuffer=[];for(let re=0;re<S.mipmaps.length;re++)N.__webglFramebuffer[re]=s.createFramebuffer()}else N.__webglFramebuffer=s.createFramebuffer();if(Se)for(let re=0,pe=K.length;re<pe;re++){const He=n.get(K[re]);He.__webglTexture===void 0&&(He.__webglTexture=s.createTexture(),a.memory.textures++)}if(R.samples>0&&Ce(R)===!1){N.__webglMultisampledFramebuffer=s.createFramebuffer(),N.__webglColorRenderbuffer=[],t.bindFramebuffer(s.FRAMEBUFFER,N.__webglMultisampledFramebuffer);for(let re=0;re<K.length;re++){const pe=K[re];N.__webglColorRenderbuffer[re]=s.createRenderbuffer(),s.bindRenderbuffer(s.RENDERBUFFER,N.__webglColorRenderbuffer[re]);const He=r.convert(pe.format,pe.colorSpace),Q=r.convert(pe.type),fe=y(pe.internalFormat,He,Q,pe.colorSpace,R.isXRRenderTarget===!0),Ee=he(R);s.renderbufferStorageMultisample(s.RENDERBUFFER,Ee,fe,R.width,R.height),s.framebufferRenderbuffer(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0+re,s.RENDERBUFFER,N.__webglColorRenderbuffer[re])}s.bindRenderbuffer(s.RENDERBUFFER,null),R.depthBuffer&&(N.__webglDepthRenderbuffer=s.createRenderbuffer(),ie(N.__webglDepthRenderbuffer,R,!0)),t.bindFramebuffer(s.FRAMEBUFFER,null)}}if(k){t.bindTexture(s.TEXTURE_CUBE_MAP,$.__webglTexture),Ue(s.TEXTURE_CUBE_MAP,S);for(let re=0;re<6;re++)if(S.mipmaps&&S.mipmaps.length>0)for(let pe=0;pe<S.mipmaps.length;pe++)ye(N.__webglFramebuffer[re][pe],R,S,s.COLOR_ATTACHMENT0,s.TEXTURE_CUBE_MAP_POSITIVE_X+re,pe);else ye(N.__webglFramebuffer[re],R,S,s.COLOR_ATTACHMENT0,s.TEXTURE_CUBE_MAP_POSITIVE_X+re,0);p(S)&&f(s.TEXTURE_CUBE_MAP),t.unbindTexture()}else if(Se){for(let re=0,pe=K.length;re<pe;re++){const He=K[re],Q=n.get(He);t.bindTexture(s.TEXTURE_2D,Q.__webglTexture),Ue(s.TEXTURE_2D,He),ye(N.__webglFramebuffer,R,He,s.COLOR_ATTACHMENT0+re,s.TEXTURE_2D,0),p(He)&&f(s.TEXTURE_2D)}t.unbindTexture()}else{let re=s.TEXTURE_2D;if((R.isWebGL3DRenderTarget||R.isWebGLArrayRenderTarget)&&(re=R.isWebGL3DRenderTarget?s.TEXTURE_3D:s.TEXTURE_2D_ARRAY),t.bindTexture(re,$.__webglTexture),Ue(re,S),S.mipmaps&&S.mipmaps.length>0)for(let pe=0;pe<S.mipmaps.length;pe++)ye(N.__webglFramebuffer[pe],R,S,s.COLOR_ATTACHMENT0,re,pe);else ye(N.__webglFramebuffer,R,S,s.COLOR_ATTACHMENT0,re,0);p(S)&&f(re),t.unbindTexture()}R.depthBuffer&&Ae(R)}function Ge(R){const S=R.textures;for(let N=0,$=S.length;N<$;N++){const K=S[N];if(p(K)){const k=g(R),Se=n.get(K).__webglTexture;t.bindTexture(k,Se),f(k),t.unbindTexture()}}}const lt=[],L=[];function se(R){if(R.samples>0){if(Ce(R)===!1){const S=R.textures,N=R.width,$=R.height;let K=s.COLOR_BUFFER_BIT;const k=R.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT,Se=n.get(R),re=S.length>1;if(re)for(let pe=0;pe<S.length;pe++)t.bindFramebuffer(s.FRAMEBUFFER,Se.__webglMultisampledFramebuffer),s.framebufferRenderbuffer(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0+pe,s.RENDERBUFFER,null),t.bindFramebuffer(s.FRAMEBUFFER,Se.__webglFramebuffer),s.framebufferTexture2D(s.DRAW_FRAMEBUFFER,s.COLOR_ATTACHMENT0+pe,s.TEXTURE_2D,null,0);t.bindFramebuffer(s.READ_FRAMEBUFFER,Se.__webglMultisampledFramebuffer),t.bindFramebuffer(s.DRAW_FRAMEBUFFER,Se.__webglFramebuffer);for(let pe=0;pe<S.length;pe++){if(R.resolveDepthBuffer&&(R.depthBuffer&&(K|=s.DEPTH_BUFFER_BIT),R.stencilBuffer&&R.resolveStencilBuffer&&(K|=s.STENCIL_BUFFER_BIT)),re){s.framebufferRenderbuffer(s.READ_FRAMEBUFFER,s.COLOR_ATTACHMENT0,s.RENDERBUFFER,Se.__webglColorRenderbuffer[pe]);const He=n.get(S[pe]).__webglTexture;s.framebufferTexture2D(s.DRAW_FRAMEBUFFER,s.COLOR_ATTACHMENT0,s.TEXTURE_2D,He,0)}s.blitFramebuffer(0,0,N,$,0,0,N,$,K,s.NEAREST),l===!0&&(lt.length=0,L.length=0,lt.push(s.COLOR_ATTACHMENT0+pe),R.depthBuffer&&R.resolveDepthBuffer===!1&&(lt.push(k),L.push(k),s.invalidateFramebuffer(s.DRAW_FRAMEBUFFER,L)),s.invalidateFramebuffer(s.READ_FRAMEBUFFER,lt))}if(t.bindFramebuffer(s.READ_FRAMEBUFFER,null),t.bindFramebuffer(s.DRAW_FRAMEBUFFER,null),re)for(let pe=0;pe<S.length;pe++){t.bindFramebuffer(s.FRAMEBUFFER,Se.__webglMultisampledFramebuffer),s.framebufferRenderbuffer(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0+pe,s.RENDERBUFFER,Se.__webglColorRenderbuffer[pe]);const He=n.get(S[pe]).__webglTexture;t.bindFramebuffer(s.FRAMEBUFFER,Se.__webglFramebuffer),s.framebufferTexture2D(s.DRAW_FRAMEBUFFER,s.COLOR_ATTACHMENT0+pe,s.TEXTURE_2D,He,0)}t.bindFramebuffer(s.DRAW_FRAMEBUFFER,Se.__webglMultisampledFramebuffer)}else if(R.depthBuffer&&R.resolveDepthBuffer===!1&&l){const S=R.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT;s.invalidateFramebuffer(s.DRAW_FRAMEBUFFER,[S])}}}function he(R){return Math.min(i.maxSamples,R.samples)}function Ce(R){const S=n.get(R);return R.samples>0&&e.has("WEBGL_multisampled_render_to_texture")===!0&&S.__useRenderToTexture!==!1}function xe(R){const S=a.render.frame;h.get(R)!==S&&(h.set(R,S),R.update())}function Ie(R,S){const N=R.colorSpace,$=R.format,K=R.type;return R.isCompressedTexture===!0||R.isVideoTexture===!0||N!==Di&&N!==An&&(Ye.getTransfer(N)===et?($!==Kt||K!==vn)&&console.warn("THREE.WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):console.error("THREE.WebGLTextures: Unsupported texture color space:",N)),S}function ge(R){return typeof HTMLImageElement<"u"&&R instanceof HTMLImageElement?(c.width=R.naturalWidth||R.width,c.height=R.naturalHeight||R.height):typeof VideoFrame<"u"&&R instanceof VideoFrame?(c.width=R.displayWidth,c.height=R.displayHeight):(c.width=R.width,c.height=R.height),c}this.allocateTextureUnit=z,this.resetTextureUnits=B,this.setTexture2D=Y,this.setTexture2DArray=W,this.setTexture3D=Z,this.setTextureCube=V,this.rebindTextures=ze,this.setupRenderTarget=st,this.updateRenderTargetMipmap=Ge,this.updateMultisampleRenderTarget=se,this.setupDepthRenderbuffer=Ae,this.setupFrameBufferTexture=ye,this.useMultisampledRTT=Ce}function gg(s,e){function t(n,i=An){let r;const a=Ye.getTransfer(i);if(n===vn)return s.UNSIGNED_BYTE;if(n===Ya)return s.UNSIGNED_SHORT_4_4_4_4;if(n===ja)return s.UNSIGNED_SHORT_5_5_5_1;if(n===ac)return s.UNSIGNED_INT_5_9_9_9_REV;if(n===sc)return s.BYTE;if(n===rc)return s.SHORT;if(n===Qi)return s.UNSIGNED_SHORT;if(n===$a)return s.INT;if(n===ei)return s.UNSIGNED_INT;if(n===pn)return s.FLOAT;if(n===es)return s.HALF_FLOAT;if(n===oc)return s.ALPHA;if(n===lc)return s.RGB;if(n===Kt)return s.RGBA;if(n===cc)return s.LUMINANCE;if(n===hc)return s.LUMINANCE_ALPHA;if(n===wi)return s.DEPTH_COMPONENT;if(n===Li)return s.DEPTH_STENCIL;if(n===dc)return s.RED;if(n===Za)return s.RED_INTEGER;if(n===uc)return s.RG;if(n===Ka)return s.RG_INTEGER;if(n===Ja)return s.RGBA_INTEGER;if(n===Os||n===Bs||n===zs||n===Hs)if(a===et)if(r=e.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(n===Os)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(n===Bs)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(n===zs)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(n===Hs)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=e.get("WEBGL_compressed_texture_s3tc"),r!==null){if(n===Os)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(n===Bs)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(n===zs)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(n===Hs)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(n===aa||n===oa||n===la||n===ca)if(r=e.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(n===aa)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(n===oa)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(n===la)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(n===ca)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(n===ha||n===da||n===ua)if(r=e.get("WEBGL_compressed_texture_etc"),r!==null){if(n===ha||n===da)return a===et?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(n===ua)return a===et?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC}else return null;if(n===fa||n===pa||n===ma||n===ga||n===_a||n===va||n===ya||n===xa||n===Ma||n===Sa||n===ba||n===Ea||n===wa||n===Ta)if(r=e.get("WEBGL_compressed_texture_astc"),r!==null){if(n===fa)return a===et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(n===pa)return a===et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(n===ma)return a===et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(n===ga)return a===et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(n===_a)return a===et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(n===va)return a===et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(n===ya)return a===et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(n===xa)return a===et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(n===Ma)return a===et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(n===Sa)return a===et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(n===ba)return a===et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(n===Ea)return a===et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(n===wa)return a===et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(n===Ta)return a===et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(n===Vs||n===Aa||n===Ra)if(r=e.get("EXT_texture_compression_bptc"),r!==null){if(n===Vs)return a===et?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(n===Aa)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(n===Ra)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(n===fc||n===Ca||n===Pa||n===La)if(r=e.get("EXT_texture_compression_rgtc"),r!==null){if(n===Vs)return r.COMPRESSED_RED_RGTC1_EXT;if(n===Ca)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(n===Pa)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(n===La)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return n===Pi?s.UNSIGNED_INT_24_8:s[n]!==void 0?s[n]:null}return{convert:t}}const _g={type:"move"};class Wr{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new gt,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new gt,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new I,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new I),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new gt,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new I,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new I),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){const t=this._hand;if(t)for(const n of e.hand.values())this._getHandJoint(t,n)}return this.dispatchEvent({type:"connected",data:e}),this}disconnect(e){return this.dispatchEvent({type:"disconnected",data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,n){let i=null,r=null,a=null;const o=this._targetRay,l=this._grip,c=this._hand;if(e&&t.session.visibilityState!=="visible-blurred"){if(c&&e.hand){a=!0;for(const v of e.hand.values()){const p=t.getJointPose(v,n),f=this._getHandJoint(c,v);p!==null&&(f.matrix.fromArray(p.transform.matrix),f.matrix.decompose(f.position,f.rotation,f.scale),f.matrixWorldNeedsUpdate=!0,f.jointRadius=p.radius),f.visible=p!==null}const h=c.joints["index-finger-tip"],d=c.joints["thumb-tip"],u=h.position.distanceTo(d.position),m=.02,_=.005;c.inputState.pinching&&u>m+_?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:e.handedness,target:this})):!c.inputState.pinching&&u<=m-_&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:e.handedness,target:this}))}else l!==null&&e.gripSpace&&(r=t.getPose(e.gripSpace,n),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.rotation,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1));o!==null&&(i=t.getPose(e.targetRaySpace,n),i===null&&r!==null&&(i=r),i!==null&&(o.matrix.fromArray(i.transform.matrix),o.matrix.decompose(o.position,o.rotation,o.scale),o.matrixWorldNeedsUpdate=!0,i.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(i.linearVelocity)):o.hasLinearVelocity=!1,i.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(i.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(_g)))}return o!==null&&(o.visible=i!==null),l!==null&&(l.visible=r!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){const n=new gt;n.matrixAutoUpdate=!1,n.visible=!1,e.joints[t.jointName]=n,e.add(n)}return e.joints[t.jointName]}}const vg=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,yg=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`;class xg{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t,n){if(this.texture===null){const i=new Dt,r=e.properties.get(i);r.__webglTexture=t.texture,(t.depthNear!==n.depthNear||t.depthFar!==n.depthFar)&&(this.depthNear=t.depthNear,this.depthFar=t.depthFar),this.texture=i}}getMesh(e){if(this.texture!==null&&this.mesh===null){const t=e.cameras[0].viewport,n=new In({vertexShader:vg,fragmentShader:yg,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new we(new ni(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}}class Mg extends Fi{constructor(e,t){super();const n=this;let i=null,r=1,a=null,o="local-floor",l=1,c=null,h=null,d=null,u=null,m=null,_=null;const v=new xg,p=t.getContextAttributes();let f=null,g=null;const y=[],x=[],T=new De;let w=null;const A=new Vt;A.viewport=new dt;const C=new Vt;C.viewport=new dt;const E=[A,C],M=new Hd;let P=null,B=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(q){let ee=y[q];return ee===void 0&&(ee=new Wr,y[q]=ee),ee.getTargetRaySpace()},this.getControllerGrip=function(q){let ee=y[q];return ee===void 0&&(ee=new Wr,y[q]=ee),ee.getGripSpace()},this.getHand=function(q){let ee=y[q];return ee===void 0&&(ee=new Wr,y[q]=ee),ee.getHandSpace()};function z(q){const ee=x.indexOf(q.inputSource);if(ee===-1)return;const ye=y[ee];ye!==void 0&&(ye.update(q.inputSource,q.frame,c||a),ye.dispatchEvent({type:q.type,data:q.inputSource}))}function X(){i.removeEventListener("select",z),i.removeEventListener("selectstart",z),i.removeEventListener("selectend",z),i.removeEventListener("squeeze",z),i.removeEventListener("squeezestart",z),i.removeEventListener("squeezeend",z),i.removeEventListener("end",X),i.removeEventListener("inputsourceschange",Y);for(let q=0;q<y.length;q++){const ee=x[q];ee!==null&&(x[q]=null,y[q].disconnect(ee))}P=null,B=null,v.reset(),e.setRenderTarget(f),m=null,u=null,d=null,i=null,g=null,je.stop(),n.isPresenting=!1,e.setPixelRatio(w),e.setSize(T.width,T.height,!1),n.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(q){r=q,n.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(q){o=q,n.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function(q){c=q},this.getBaseLayer=function(){return u!==null?u:m},this.getBinding=function(){return d},this.getFrame=function(){return _},this.getSession=function(){return i},this.setSession=async function(q){if(i=q,i!==null){if(f=e.getRenderTarget(),i.addEventListener("select",z),i.addEventListener("selectstart",z),i.addEventListener("selectend",z),i.addEventListener("squeeze",z),i.addEventListener("squeezestart",z),i.addEventListener("squeezeend",z),i.addEventListener("end",X),i.addEventListener("inputsourceschange",Y),p.xrCompatible!==!0&&await t.makeXRCompatible(),w=e.getPixelRatio(),e.getSize(T),i.enabledFeatures!==void 0&&i.enabledFeatures.includes("layers")){let ye=null,ie=null,le=null;p.depth&&(le=p.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,ye=p.stencil?Li:wi,ie=p.stencil?Pi:ei);const Ae={colorFormat:t.RGBA8,depthFormat:le,scaleFactor:r};d=new XRWebGLBinding(i,t),u=d.createProjectionLayer(Ae),i.updateRenderState({layers:[u]}),e.setPixelRatio(1),e.setSize(u.textureWidth,u.textureHeight,!1),g=new ti(u.textureWidth,u.textureHeight,{format:Kt,type:vn,depthTexture:new Tc(u.textureWidth,u.textureHeight,ie,void 0,void 0,void 0,void 0,void 0,void 0,ye),stencilBuffer:p.stencil,colorSpace:e.outputColorSpace,samples:p.antialias?4:0,resolveDepthBuffer:u.ignoreDepthValues===!1})}else{const ye={antialias:p.antialias,alpha:!0,depth:p.depth,stencil:p.stencil,framebufferScaleFactor:r};m=new XRWebGLLayer(i,t,ye),i.updateRenderState({baseLayer:m}),e.setPixelRatio(1),e.setSize(m.framebufferWidth,m.framebufferHeight,!1),g=new ti(m.framebufferWidth,m.framebufferHeight,{format:Kt,type:vn,colorSpace:e.outputColorSpace,stencilBuffer:p.stencil})}g.isXRRenderTarget=!0,this.setFoveation(l),c=null,a=await i.requestReferenceSpace(o),je.setContext(i),je.start(),n.isPresenting=!0,n.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(i!==null)return i.environmentBlendMode},this.getDepthTexture=function(){return v.getDepthTexture()};function Y(q){for(let ee=0;ee<q.removed.length;ee++){const ye=q.removed[ee],ie=x.indexOf(ye);ie>=0&&(x[ie]=null,y[ie].disconnect(ye))}for(let ee=0;ee<q.added.length;ee++){const ye=q.added[ee];let ie=x.indexOf(ye);if(ie===-1){for(let Ae=0;Ae<y.length;Ae++)if(Ae>=x.length){x.push(ye),ie=Ae;break}else if(x[Ae]===null){x[Ae]=ye,ie=Ae;break}if(ie===-1)break}const le=y[ie];le&&le.connect(ye)}}const W=new I,Z=new I;function V(q,ee,ye){W.setFromMatrixPosition(ee.matrixWorld),Z.setFromMatrixPosition(ye.matrixWorld);const ie=W.distanceTo(Z),le=ee.projectionMatrix.elements,Ae=ye.projectionMatrix.elements,ze=le[14]/(le[10]-1),st=le[14]/(le[10]+1),Ge=(le[9]+1)/le[5],lt=(le[9]-1)/le[5],L=(le[8]-1)/le[0],se=(Ae[8]+1)/Ae[0],he=ze*L,Ce=ze*se,xe=ie/(-L+se),Ie=xe*-L;if(ee.matrixWorld.decompose(q.position,q.quaternion,q.scale),q.translateX(Ie),q.translateZ(xe),q.matrixWorld.compose(q.position,q.quaternion,q.scale),q.matrixWorldInverse.copy(q.matrixWorld).invert(),le[10]===-1)q.projectionMatrix.copy(ee.projectionMatrix),q.projectionMatrixInverse.copy(ee.projectionMatrixInverse);else{const ge=ze+xe,R=st+xe,S=he-Ie,N=Ce+(ie-Ie),$=Ge*st/R*ge,K=lt*st/R*ge;q.projectionMatrix.makePerspective(S,N,$,K,ge,R),q.projectionMatrixInverse.copy(q.projectionMatrix).invert()}}function te(q,ee){ee===null?q.matrixWorld.copy(q.matrix):q.matrixWorld.multiplyMatrices(ee.matrixWorld,q.matrix),q.matrixWorldInverse.copy(q.matrixWorld).invert()}this.updateCamera=function(q){if(i===null)return;let ee=q.near,ye=q.far;v.texture!==null&&(v.depthNear>0&&(ee=v.depthNear),v.depthFar>0&&(ye=v.depthFar)),M.near=C.near=A.near=ee,M.far=C.far=A.far=ye,(P!==M.near||B!==M.far)&&(i.updateRenderState({depthNear:M.near,depthFar:M.far}),P=M.near,B=M.far),A.layers.mask=q.layers.mask|2,C.layers.mask=q.layers.mask|4,M.layers.mask=A.layers.mask|C.layers.mask;const ie=q.parent,le=M.cameras;te(M,ie);for(let Ae=0;Ae<le.length;Ae++)te(le[Ae],ie);le.length===2?V(M,A,C):M.projectionMatrix.copy(A.projectionMatrix),ue(q,M,ie)};function ue(q,ee,ye){ye===null?q.matrix.copy(ee.matrixWorld):(q.matrix.copy(ye.matrixWorld),q.matrix.invert(),q.matrix.multiply(ee.matrixWorld)),q.matrix.decompose(q.position,q.quaternion,q.scale),q.updateMatrixWorld(!0),q.projectionMatrix.copy(ee.projectionMatrix),q.projectionMatrixInverse.copy(ee.projectionMatrixInverse),q.isPerspectiveCamera&&(q.fov=Ia*2*Math.atan(1/q.projectionMatrix.elements[5]),q.zoom=1)}this.getCamera=function(){return M},this.getFoveation=function(){if(!(u===null&&m===null))return l},this.setFoveation=function(q){l=q,u!==null&&(u.fixedFoveation=q),m!==null&&m.fixedFoveation!==void 0&&(m.fixedFoveation=q)},this.hasDepthSensing=function(){return v.texture!==null},this.getDepthSensingMesh=function(){return v.getMesh(M)};let be=null;function Ue(q,ee){if(h=ee.getViewerPose(c||a),_=ee,h!==null){const ye=h.views;m!==null&&(e.setRenderTargetFramebuffer(g,m.framebuffer),e.setRenderTarget(g));let ie=!1;ye.length!==M.cameras.length&&(M.cameras.length=0,ie=!0);for(let Ae=0;Ae<ye.length;Ae++){const ze=ye[Ae];let st=null;if(m!==null)st=m.getViewport(ze);else{const lt=d.getViewSubImage(u,ze);st=lt.viewport,Ae===0&&(e.setRenderTargetTextures(g,lt.colorTexture,u.ignoreDepthValues?void 0:lt.depthStencilTexture),e.setRenderTarget(g))}let Ge=E[Ae];Ge===void 0&&(Ge=new Vt,Ge.layers.enable(Ae),Ge.viewport=new dt,E[Ae]=Ge),Ge.matrix.fromArray(ze.transform.matrix),Ge.matrix.decompose(Ge.position,Ge.quaternion,Ge.scale),Ge.projectionMatrix.fromArray(ze.projectionMatrix),Ge.projectionMatrixInverse.copy(Ge.projectionMatrix).invert(),Ge.viewport.set(st.x,st.y,st.width,st.height),Ae===0&&(M.matrix.copy(Ge.matrix),M.matrix.decompose(M.position,M.quaternion,M.scale)),ie===!0&&M.cameras.push(Ge)}const le=i.enabledFeatures;if(le&&le.includes("depth-sensing")){const Ae=d.getDepthInformation(ye[0]);Ae&&Ae.isValid&&Ae.texture&&v.init(e,Ae,i.renderState)}}for(let ye=0;ye<y.length;ye++){const ie=x[ye],le=y[ye];ie!==null&&le!==void 0&&le.update(ie,ee,c||a)}be&&be(q,ee),ee.detectedPlanes&&n.dispatchEvent({type:"planesdetected",data:ee}),_=null}const je=new Cc;je.setAnimationLoop(Ue),this.setAnimationLoop=function(q){be=q},this.dispose=function(){}}}const Gn=new en,Sg=new at;function bg(s,e){function t(p,f){p.matrixAutoUpdate===!0&&p.updateMatrix(),f.value.copy(p.matrix)}function n(p,f){f.color.getRGB(p.fogColor.value,Sc(s)),f.isFog?(p.fogNear.value=f.near,p.fogFar.value=f.far):f.isFogExp2&&(p.fogDensity.value=f.density)}function i(p,f,g,y,x){f.isMeshBasicMaterial||f.isMeshLambertMaterial?r(p,f):f.isMeshToonMaterial?(r(p,f),d(p,f)):f.isMeshPhongMaterial?(r(p,f),h(p,f)):f.isMeshStandardMaterial?(r(p,f),u(p,f),f.isMeshPhysicalMaterial&&m(p,f,x)):f.isMeshMatcapMaterial?(r(p,f),_(p,f)):f.isMeshDepthMaterial?r(p,f):f.isMeshDistanceMaterial?(r(p,f),v(p,f)):f.isMeshNormalMaterial?r(p,f):f.isLineBasicMaterial?(a(p,f),f.isLineDashedMaterial&&o(p,f)):f.isPointsMaterial?l(p,f,g,y):f.isSpriteMaterial?c(p,f):f.isShadowMaterial?(p.color.value.copy(f.color),p.opacity.value=f.opacity):f.isShaderMaterial&&(f.uniformsNeedUpdate=!1)}function r(p,f){p.opacity.value=f.opacity,f.color&&p.diffuse.value.copy(f.color),f.emissive&&p.emissive.value.copy(f.emissive).multiplyScalar(f.emissiveIntensity),f.map&&(p.map.value=f.map,t(f.map,p.mapTransform)),f.alphaMap&&(p.alphaMap.value=f.alphaMap,t(f.alphaMap,p.alphaMapTransform)),f.bumpMap&&(p.bumpMap.value=f.bumpMap,t(f.bumpMap,p.bumpMapTransform),p.bumpScale.value=f.bumpScale,f.side===At&&(p.bumpScale.value*=-1)),f.normalMap&&(p.normalMap.value=f.normalMap,t(f.normalMap,p.normalMapTransform),p.normalScale.value.copy(f.normalScale),f.side===At&&p.normalScale.value.negate()),f.displacementMap&&(p.displacementMap.value=f.displacementMap,t(f.displacementMap,p.displacementMapTransform),p.displacementScale.value=f.displacementScale,p.displacementBias.value=f.displacementBias),f.emissiveMap&&(p.emissiveMap.value=f.emissiveMap,t(f.emissiveMap,p.emissiveMapTransform)),f.specularMap&&(p.specularMap.value=f.specularMap,t(f.specularMap,p.specularMapTransform)),f.alphaTest>0&&(p.alphaTest.value=f.alphaTest);const g=e.get(f),y=g.envMap,x=g.envMapRotation;y&&(p.envMap.value=y,Gn.copy(x),Gn.x*=-1,Gn.y*=-1,Gn.z*=-1,y.isCubeTexture&&y.isRenderTargetTexture===!1&&(Gn.y*=-1,Gn.z*=-1),p.envMapRotation.value.setFromMatrix4(Sg.makeRotationFromEuler(Gn)),p.flipEnvMap.value=y.isCubeTexture&&y.isRenderTargetTexture===!1?-1:1,p.reflectivity.value=f.reflectivity,p.ior.value=f.ior,p.refractionRatio.value=f.refractionRatio),f.lightMap&&(p.lightMap.value=f.lightMap,p.lightMapIntensity.value=f.lightMapIntensity,t(f.lightMap,p.lightMapTransform)),f.aoMap&&(p.aoMap.value=f.aoMap,p.aoMapIntensity.value=f.aoMapIntensity,t(f.aoMap,p.aoMapTransform))}function a(p,f){p.diffuse.value.copy(f.color),p.opacity.value=f.opacity,f.map&&(p.map.value=f.map,t(f.map,p.mapTransform))}function o(p,f){p.dashSize.value=f.dashSize,p.totalSize.value=f.dashSize+f.gapSize,p.scale.value=f.scale}function l(p,f,g,y){p.diffuse.value.copy(f.color),p.opacity.value=f.opacity,p.size.value=f.size*g,p.scale.value=y*.5,f.map&&(p.map.value=f.map,t(f.map,p.uvTransform)),f.alphaMap&&(p.alphaMap.value=f.alphaMap,t(f.alphaMap,p.alphaMapTransform)),f.alphaTest>0&&(p.alphaTest.value=f.alphaTest)}function c(p,f){p.diffuse.value.copy(f.color),p.opacity.value=f.opacity,p.rotation.value=f.rotation,f.map&&(p.map.value=f.map,t(f.map,p.mapTransform)),f.alphaMap&&(p.alphaMap.value=f.alphaMap,t(f.alphaMap,p.alphaMapTransform)),f.alphaTest>0&&(p.alphaTest.value=f.alphaTest)}function h(p,f){p.specular.value.copy(f.specular),p.shininess.value=Math.max(f.shininess,1e-4)}function d(p,f){f.gradientMap&&(p.gradientMap.value=f.gradientMap)}function u(p,f){p.metalness.value=f.metalness,f.metalnessMap&&(p.metalnessMap.value=f.metalnessMap,t(f.metalnessMap,p.metalnessMapTransform)),p.roughness.value=f.roughness,f.roughnessMap&&(p.roughnessMap.value=f.roughnessMap,t(f.roughnessMap,p.roughnessMapTransform)),f.envMap&&(p.envMapIntensity.value=f.envMapIntensity)}function m(p,f,g){p.ior.value=f.ior,f.sheen>0&&(p.sheenColor.value.copy(f.sheenColor).multiplyScalar(f.sheen),p.sheenRoughness.value=f.sheenRoughness,f.sheenColorMap&&(p.sheenColorMap.value=f.sheenColorMap,t(f.sheenColorMap,p.sheenColorMapTransform)),f.sheenRoughnessMap&&(p.sheenRoughnessMap.value=f.sheenRoughnessMap,t(f.sheenRoughnessMap,p.sheenRoughnessMapTransform))),f.clearcoat>0&&(p.clearcoat.value=f.clearcoat,p.clearcoatRoughness.value=f.clearcoatRoughness,f.clearcoatMap&&(p.clearcoatMap.value=f.clearcoatMap,t(f.clearcoatMap,p.clearcoatMapTransform)),f.clearcoatRoughnessMap&&(p.clearcoatRoughnessMap.value=f.clearcoatRoughnessMap,t(f.clearcoatRoughnessMap,p.clearcoatRoughnessMapTransform)),f.clearcoatNormalMap&&(p.clearcoatNormalMap.value=f.clearcoatNormalMap,t(f.clearcoatNormalMap,p.clearcoatNormalMapTransform),p.clearcoatNormalScale.value.copy(f.clearcoatNormalScale),f.side===At&&p.clearcoatNormalScale.value.negate())),f.dispersion>0&&(p.dispersion.value=f.dispersion),f.iridescence>0&&(p.iridescence.value=f.iridescence,p.iridescenceIOR.value=f.iridescenceIOR,p.iridescenceThicknessMinimum.value=f.iridescenceThicknessRange[0],p.iridescenceThicknessMaximum.value=f.iridescenceThicknessRange[1],f.iridescenceMap&&(p.iridescenceMap.value=f.iridescenceMap,t(f.iridescenceMap,p.iridescenceMapTransform)),f.iridescenceThicknessMap&&(p.iridescenceThicknessMap.value=f.iridescenceThicknessMap,t(f.iridescenceThicknessMap,p.iridescenceThicknessMapTransform))),f.transmission>0&&(p.transmission.value=f.transmission,p.transmissionSamplerMap.value=g.texture,p.transmissionSamplerSize.value.set(g.width,g.height),f.transmissionMap&&(p.transmissionMap.value=f.transmissionMap,t(f.transmissionMap,p.transmissionMapTransform)),p.thickness.value=f.thickness,f.thicknessMap&&(p.thicknessMap.value=f.thicknessMap,t(f.thicknessMap,p.thicknessMapTransform)),p.attenuationDistance.value=f.attenuationDistance,p.attenuationColor.value.copy(f.attenuationColor)),f.anisotropy>0&&(p.anisotropyVector.value.set(f.anisotropy*Math.cos(f.anisotropyRotation),f.anisotropy*Math.sin(f.anisotropyRotation)),f.anisotropyMap&&(p.anisotropyMap.value=f.anisotropyMap,t(f.anisotropyMap,p.anisotropyMapTransform))),p.specularIntensity.value=f.specularIntensity,p.specularColor.value.copy(f.specularColor),f.specularColorMap&&(p.specularColorMap.value=f.specularColorMap,t(f.specularColorMap,p.specularColorMapTransform)),f.specularIntensityMap&&(p.specularIntensityMap.value=f.specularIntensityMap,t(f.specularIntensityMap,p.specularIntensityMapTransform))}function _(p,f){f.matcap&&(p.matcap.value=f.matcap)}function v(p,f){const g=e.get(f).light;p.referencePosition.value.setFromMatrixPosition(g.matrixWorld),p.nearDistance.value=g.shadow.camera.near,p.farDistance.value=g.shadow.camera.far}return{refreshFogUniforms:n,refreshMaterialUniforms:i}}function Eg(s,e,t,n){let i={},r={},a=[];const o=s.getParameter(s.MAX_UNIFORM_BUFFER_BINDINGS);function l(g,y){const x=y.program;n.uniformBlockBinding(g,x)}function c(g,y){let x=i[g.id];x===void 0&&(_(g),x=h(g),i[g.id]=x,g.addEventListener("dispose",p));const T=y.program;n.updateUBOMapping(g,T);const w=e.render.frame;r[g.id]!==w&&(u(g),r[g.id]=w)}function h(g){const y=d();g.__bindingPointIndex=y;const x=s.createBuffer(),T=g.__size,w=g.usage;return s.bindBuffer(s.UNIFORM_BUFFER,x),s.bufferData(s.UNIFORM_BUFFER,T,w),s.bindBuffer(s.UNIFORM_BUFFER,null),s.bindBufferBase(s.UNIFORM_BUFFER,y,x),x}function d(){for(let g=0;g<o;g++)if(a.indexOf(g)===-1)return a.push(g),g;return console.error("THREE.WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."),0}function u(g){const y=i[g.id],x=g.uniforms,T=g.__cache;s.bindBuffer(s.UNIFORM_BUFFER,y);for(let w=0,A=x.length;w<A;w++){const C=Array.isArray(x[w])?x[w]:[x[w]];for(let E=0,M=C.length;E<M;E++){const P=C[E];if(m(P,w,E,T)===!0){const B=P.__offset,z=Array.isArray(P.value)?P.value:[P.value];let X=0;for(let Y=0;Y<z.length;Y++){const W=z[Y],Z=v(W);typeof W=="number"||typeof W=="boolean"?(P.__data[0]=W,s.bufferSubData(s.UNIFORM_BUFFER,B+X,P.__data)):W.isMatrix3?(P.__data[0]=W.elements[0],P.__data[1]=W.elements[1],P.__data[2]=W.elements[2],P.__data[3]=0,P.__data[4]=W.elements[3],P.__data[5]=W.elements[4],P.__data[6]=W.elements[5],P.__data[7]=0,P.__data[8]=W.elements[6],P.__data[9]=W.elements[7],P.__data[10]=W.elements[8],P.__data[11]=0):(W.toArray(P.__data,X),X+=Z.storage/Float32Array.BYTES_PER_ELEMENT)}s.bufferSubData(s.UNIFORM_BUFFER,B,P.__data)}}}s.bindBuffer(s.UNIFORM_BUFFER,null)}function m(g,y,x,T){const w=g.value,A=y+"_"+x;if(T[A]===void 0)return typeof w=="number"||typeof w=="boolean"?T[A]=w:T[A]=w.clone(),!0;{const C=T[A];if(typeof w=="number"||typeof w=="boolean"){if(C!==w)return T[A]=w,!0}else if(C.equals(w)===!1)return C.copy(w),!0}return!1}function _(g){const y=g.uniforms;let x=0;const T=16;for(let A=0,C=y.length;A<C;A++){const E=Array.isArray(y[A])?y[A]:[y[A]];for(let M=0,P=E.length;M<P;M++){const B=E[M],z=Array.isArray(B.value)?B.value:[B.value];for(let X=0,Y=z.length;X<Y;X++){const W=z[X],Z=v(W),V=x%T,te=V%Z.boundary,ue=V+te;x+=te,ue!==0&&T-ue<Z.storage&&(x+=T-ue),B.__data=new Float32Array(Z.storage/Float32Array.BYTES_PER_ELEMENT),B.__offset=x,x+=Z.storage}}}const w=x%T;return w>0&&(x+=T-w),g.__size=x,g.__cache={},this}function v(g){const y={boundary:0,storage:0};return typeof g=="number"||typeof g=="boolean"?(y.boundary=4,y.storage=4):g.isVector2?(y.boundary=8,y.storage=8):g.isVector3||g.isColor?(y.boundary=16,y.storage=12):g.isVector4?(y.boundary=16,y.storage=16):g.isMatrix3?(y.boundary=48,y.storage=48):g.isMatrix4?(y.boundary=64,y.storage=64):g.isTexture?console.warn("THREE.WebGLRenderer: Texture samplers can not be part of an uniforms group."):console.warn("THREE.WebGLRenderer: Unsupported uniform value type.",g),y}function p(g){const y=g.target;y.removeEventListener("dispose",p);const x=a.indexOf(y.__bindingPointIndex);a.splice(x,1),s.deleteBuffer(i[y.id]),delete i[y.id],delete r[y.id]}function f(){for(const g in i)s.deleteBuffer(i[g]);a=[],i={},r={}}return{bind:l,update:c,dispose:f}}class wg{constructor(e={}){const{canvas:t=ed(),context:n=null,depth:i=!0,stencil:r=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:d=!1,reverseDepthBuffer:u=!1}=e;this.isWebGLRenderer=!0;let m;if(n!==null){if(typeof WebGLRenderingContext<"u"&&n instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");m=n.getContextAttributes().alpha}else m=a;const _=new Uint32Array(4),v=new Int32Array(4);let p=null,f=null;const g=[],y=[];this.domElement=t,this.debug={checkShaderErrors:!0,onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this._outputColorSpace=xt,this.toneMapping=Cn,this.toneMappingExposure=1;const x=this;let T=!1,w=0,A=0,C=null,E=-1,M=null;const P=new dt,B=new dt;let z=null;const X=new ke(0);let Y=0,W=t.width,Z=t.height,V=1,te=null,ue=null;const be=new dt(0,0,W,Z),Ue=new dt(0,0,W,Z);let je=!1;const q=new io;let ee=!1,ye=!1;this.transmissionResolutionScale=1;const ie=new at,le=new at,Ae=new I,ze=new dt,st={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0};let Ge=!1;function lt(){return C===null?V:1}let L=n;function se(b,U){return t.getContext(b,U)}try{const b={alpha:!0,depth:i,stencil:r,antialias:o,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:d};if("setAttribute"in t&&t.setAttribute("data-engine",`three.js r${Xa}`),t.addEventListener("webglcontextlost",j,!1),t.addEventListener("webglcontextrestored",de,!1),t.addEventListener("webglcontextcreationerror",ce,!1),L===null){const U="webgl2";if(L=se(U,b),L===null)throw se(U)?new Error("Error creating WebGL context with your selected attributes."):new Error("Error creating WebGL context.")}}catch(b){throw console.error("THREE.WebGLRenderer: "+b.message),b}let he,Ce,xe,Ie,ge,R,S,N,$,K,k,Se,re,pe,He,Q,fe,Ee,Me,_e,Ve,Oe,nt,D;function ae(){he=new Up(L),he.init(),Oe=new gg(L,he),Ce=new Rp(L,he,e,Oe),xe=new pg(L,he),Ce.reverseDepthBuffer&&u&&xe.buffers.depth.setReversed(!0),Ie=new kp(L),ge=new tg,R=new mg(L,he,xe,ge,Ce,Oe,Ie),S=new Pp(x),N=new Ip(x),$=new Gd(L),nt=new Tp(L,$),K=new Fp(L,$,Ie,nt),k=new Bp(L,K,$,Ie),Me=new Op(L,Ce,R),Q=new Cp(ge),Se=new eg(x,S,N,he,Ce,nt,Q),re=new bg(x,ge),pe=new ig,He=new cg(he),Ee=new wp(x,S,N,xe,k,m,l),fe=new ug(x,k,Ce),D=new Eg(L,Ie,Ce,xe),_e=new Ap(L,he,Ie),Ve=new Np(L,he,Ie),Ie.programs=Se.programs,x.capabilities=Ce,x.extensions=he,x.properties=ge,x.renderLists=pe,x.shadowMap=fe,x.state=xe,x.info=Ie}ae();const G=new Mg(x,L);this.xr=G,this.getContext=function(){return L},this.getContextAttributes=function(){return L.getContextAttributes()},this.forceContextLoss=function(){const b=he.get("WEBGL_lose_context");b&&b.loseContext()},this.forceContextRestore=function(){const b=he.get("WEBGL_lose_context");b&&b.restoreContext()},this.getPixelRatio=function(){return V},this.setPixelRatio=function(b){b!==void 0&&(V=b,this.setSize(W,Z,!1))},this.getSize=function(b){return b.set(W,Z)},this.setSize=function(b,U,O=!0){if(G.isPresenting){console.warn("THREE.WebGLRenderer: Can't change size while VR device is presenting.");return}W=b,Z=U,t.width=Math.floor(b*V),t.height=Math.floor(U*V),O===!0&&(t.style.width=b+"px",t.style.height=U+"px"),this.setViewport(0,0,b,U)},this.getDrawingBufferSize=function(b){return b.set(W*V,Z*V).floor()},this.setDrawingBufferSize=function(b,U,O){W=b,Z=U,V=O,t.width=Math.floor(b*O),t.height=Math.floor(U*O),this.setViewport(0,0,b,U)},this.getCurrentViewport=function(b){return b.copy(P)},this.getViewport=function(b){return b.copy(be)},this.setViewport=function(b,U,O,H){b.isVector4?be.set(b.x,b.y,b.z,b.w):be.set(b,U,O,H),xe.viewport(P.copy(be).multiplyScalar(V).round())},this.getScissor=function(b){return b.copy(Ue)},this.setScissor=function(b,U,O,H){b.isVector4?Ue.set(b.x,b.y,b.z,b.w):Ue.set(b,U,O,H),xe.scissor(B.copy(Ue).multiplyScalar(V).round())},this.getScissorTest=function(){return je},this.setScissorTest=function(b){xe.setScissorTest(je=b)},this.setOpaqueSort=function(b){te=b},this.setTransparentSort=function(b){ue=b},this.getClearColor=function(b){return b.copy(Ee.getClearColor())},this.setClearColor=function(){Ee.setClearColor.apply(Ee,arguments)},this.getClearAlpha=function(){return Ee.getClearAlpha()},this.setClearAlpha=function(){Ee.setClearAlpha.apply(Ee,arguments)},this.clear=function(b=!0,U=!0,O=!0){let H=0;if(b){let F=!1;if(C!==null){const J=C.texture.format;F=J===Ja||J===Ka||J===Za}if(F){const J=C.texture.type,oe=J===vn||J===ei||J===Qi||J===Pi||J===Ya||J===ja,me=Ee.getClearColor(),ve=Ee.getClearAlpha(),Pe=me.r,Le=me.g,Te=me.b;oe?(_[0]=Pe,_[1]=Le,_[2]=Te,_[3]=ve,L.clearBufferuiv(L.COLOR,0,_)):(v[0]=Pe,v[1]=Le,v[2]=Te,v[3]=ve,L.clearBufferiv(L.COLOR,0,v))}else H|=L.COLOR_BUFFER_BIT}U&&(H|=L.DEPTH_BUFFER_BIT),O&&(H|=L.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),L.clear(H)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.dispose=function(){t.removeEventListener("webglcontextlost",j,!1),t.removeEventListener("webglcontextrestored",de,!1),t.removeEventListener("webglcontextcreationerror",ce,!1),Ee.dispose(),pe.dispose(),He.dispose(),ge.dispose(),S.dispose(),N.dispose(),k.dispose(),nt.dispose(),D.dispose(),Se.dispose(),G.dispose(),G.removeEventListener("sessionstart",co),G.removeEventListener("sessionend",ho),Un.stop()};function j(b){b.preventDefault(),console.log("THREE.WebGLRenderer: Context Lost."),T=!0}function de(){console.log("THREE.WebGLRenderer: Context Restored."),T=!1;const b=Ie.autoReset,U=fe.enabled,O=fe.autoUpdate,H=fe.needsUpdate,F=fe.type;ae(),Ie.autoReset=b,fe.enabled=U,fe.autoUpdate=O,fe.needsUpdate=H,fe.type=F}function ce(b){console.error("THREE.WebGLRenderer: A WebGL context could not be created. Reason: ",b.statusMessage)}function Fe(b){const U=b.target;U.removeEventListener("dispose",Fe),ct(U)}function ct(b){Et(b),ge.remove(b)}function Et(b){const U=ge.get(b).programs;U!==void 0&&(U.forEach(function(O){Se.releaseProgram(O)}),b.isShaderMaterial&&Se.releaseShaderCache(b))}this.renderBufferDirect=function(b,U,O,H,F,J){U===null&&(U=st);const oe=F.isMesh&&F.matrixWorld.determinant()<0,me=Oc(b,U,O,H,F);xe.setMaterial(H,oe);let ve=O.index,Pe=1;if(H.wireframe===!0){if(ve=K.getWireframeAttribute(O),ve===void 0)return;Pe=2}const Le=O.drawRange,Te=O.attributes.position;let Xe=Le.start*Pe,Ze=(Le.start+Le.count)*Pe;J!==null&&(Xe=Math.max(Xe,J.start*Pe),Ze=Math.min(Ze,(J.start+J.count)*Pe)),ve!==null?(Xe=Math.max(Xe,0),Ze=Math.min(Ze,ve.count)):Te!=null&&(Xe=Math.max(Xe,0),Ze=Math.min(Ze,Te.count));const ut=Ze-Xe;if(ut<0||ut===1/0)return;nt.setup(F,H,me,O,ve);let ht,$e=_e;if(ve!==null&&(ht=$.get(ve),$e=Ve,$e.setIndex(ht)),F.isMesh)H.wireframe===!0?(xe.setLineWidth(H.wireframeLinewidth*lt()),$e.setMode(L.LINES)):$e.setMode(L.TRIANGLES);else if(F.isLine){let Re=H.linewidth;Re===void 0&&(Re=1),xe.setLineWidth(Re*lt()),F.isLineSegments?$e.setMode(L.LINES):F.isLineLoop?$e.setMode(L.LINE_LOOP):$e.setMode(L.LINE_STRIP)}else F.isPoints?$e.setMode(L.POINTS):F.isSprite&&$e.setMode(L.TRIANGLES);if(F.isBatchedMesh)if(F._multiDrawInstances!==null)$e.renderMultiDrawInstances(F._multiDrawStarts,F._multiDrawCounts,F._multiDrawCount,F._multiDrawInstances);else if(he.get("WEBGL_multi_draw"))$e.renderMultiDraw(F._multiDrawStarts,F._multiDrawCounts,F._multiDrawCount);else{const Re=F._multiDrawStarts,Mt=F._multiDrawCounts,Ke=F._multiDrawCount,qt=ve?$.get(ve).bytesPerElement:1,ii=ge.get(H).currentProgram.getUniforms();for(let Ft=0;Ft<Ke;Ft++)ii.setValue(L,"_gl_DrawID",Ft),$e.render(Re[Ft]/qt,Mt[Ft])}else if(F.isInstancedMesh)$e.renderInstances(Xe,ut,F.count);else if(O.isInstancedBufferGeometry){const Re=O._maxInstanceCount!==void 0?O._maxInstanceCount:1/0,Mt=Math.min(O.instanceCount,Re);$e.renderInstances(Xe,ut,Mt)}else $e.render(Xe,ut)};function Qe(b,U,O){b.transparent===!0&&b.side===Lt&&b.forceSinglePass===!1?(b.side=At,b.needsUpdate=!0,as(b,U,O),b.side=Dn,b.needsUpdate=!0,as(b,U,O),b.side=Lt):as(b,U,O)}this.compile=function(b,U,O=null){O===null&&(O=b),f=He.get(O),f.init(U),y.push(f),O.traverseVisible(function(F){F.isLight&&F.layers.test(U.layers)&&(f.pushLight(F),F.castShadow&&f.pushShadow(F))}),b!==O&&b.traverseVisible(function(F){F.isLight&&F.layers.test(U.layers)&&(f.pushLight(F),F.castShadow&&f.pushShadow(F))}),f.setupLights();const H=new Set;return b.traverse(function(F){if(!(F.isMesh||F.isPoints||F.isLine||F.isSprite))return;const J=F.material;if(J)if(Array.isArray(J))for(let oe=0;oe<J.length;oe++){const me=J[oe];Qe(me,O,F),H.add(me)}else Qe(J,O,F),H.add(J)}),y.pop(),f=null,H},this.compileAsync=function(b,U,O=null){const H=this.compile(b,U,O);return new Promise(F=>{function J(){if(H.forEach(function(oe){ge.get(oe).currentProgram.isReady()&&H.delete(oe)}),H.size===0){F(b);return}setTimeout(J,10)}he.get("KHR_parallel_shader_compile")!==null?J():setTimeout(J,10)})};let Xt=null;function an(b){Xt&&Xt(b)}function co(){Un.stop()}function ho(){Un.start()}const Un=new Cc;Un.setAnimationLoop(an),typeof self<"u"&&Un.setContext(self),this.setAnimationLoop=function(b){Xt=b,G.setAnimationLoop(b),b===null?Un.stop():Un.start()},G.addEventListener("sessionstart",co),G.addEventListener("sessionend",ho),this.render=function(b,U){if(U!==void 0&&U.isCamera!==!0){console.error("THREE.WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(T===!0)return;if(b.matrixWorldAutoUpdate===!0&&b.updateMatrixWorld(),U.parent===null&&U.matrixWorldAutoUpdate===!0&&U.updateMatrixWorld(),G.enabled===!0&&G.isPresenting===!0&&(G.cameraAutoUpdate===!0&&G.updateCamera(U),U=G.getCamera()),b.isScene===!0&&b.onBeforeRender(x,b,U,C),f=He.get(b,y.length),f.init(U),y.push(f),le.multiplyMatrices(U.projectionMatrix,U.matrixWorldInverse),q.setFromProjectionMatrix(le),ye=this.localClippingEnabled,ee=Q.init(this.clippingPlanes,ye),p=pe.get(b,g.length),p.init(),g.push(p),G.enabled===!0&&G.isPresenting===!0){const J=x.xr.getDepthSensingMesh();J!==null&&rr(J,U,-1/0,x.sortObjects)}rr(b,U,0,x.sortObjects),p.finish(),x.sortObjects===!0&&p.sort(te,ue),Ge=G.enabled===!1||G.isPresenting===!1||G.hasDepthSensing()===!1,Ge&&Ee.addToRenderList(p,b),this.info.render.frame++,ee===!0&&Q.beginShadows();const O=f.state.shadowsArray;fe.render(O,b,U),ee===!0&&Q.endShadows(),this.info.autoReset===!0&&this.info.reset();const H=p.opaque,F=p.transmissive;if(f.setupLights(),U.isArrayCamera){const J=U.cameras;if(F.length>0)for(let oe=0,me=J.length;oe<me;oe++){const ve=J[oe];fo(H,F,b,ve)}Ge&&Ee.render(b);for(let oe=0,me=J.length;oe<me;oe++){const ve=J[oe];uo(p,b,ve,ve.viewport)}}else F.length>0&&fo(H,F,b,U),Ge&&Ee.render(b),uo(p,b,U);C!==null&&A===0&&(R.updateMultisampleRenderTarget(C),R.updateRenderTargetMipmap(C)),b.isScene===!0&&b.onAfterRender(x,b,U),nt.resetDefaultState(),E=-1,M=null,y.pop(),y.length>0?(f=y[y.length-1],ee===!0&&Q.setGlobalState(x.clippingPlanes,f.state.camera)):f=null,g.pop(),g.length>0?p=g[g.length-1]:p=null};function rr(b,U,O,H){if(b.visible===!1)return;if(b.layers.test(U.layers)){if(b.isGroup)O=b.renderOrder;else if(b.isLOD)b.autoUpdate===!0&&b.update(U);else if(b.isLight)f.pushLight(b),b.castShadow&&f.pushShadow(b);else if(b.isSprite){if(!b.frustumCulled||q.intersectsSprite(b)){H&&ze.setFromMatrixPosition(b.matrixWorld).applyMatrix4(le);const oe=k.update(b),me=b.material;me.visible&&p.push(b,oe,me,O,ze.z,null)}}else if((b.isMesh||b.isLine||b.isPoints)&&(!b.frustumCulled||q.intersectsObject(b))){const oe=k.update(b),me=b.material;if(H&&(b.boundingSphere!==void 0?(b.boundingSphere===null&&b.computeBoundingSphere(),ze.copy(b.boundingSphere.center)):(oe.boundingSphere===null&&oe.computeBoundingSphere(),ze.copy(oe.boundingSphere.center)),ze.applyMatrix4(b.matrixWorld).applyMatrix4(le)),Array.isArray(me)){const ve=oe.groups;for(let Pe=0,Le=ve.length;Pe<Le;Pe++){const Te=ve[Pe],Xe=me[Te.materialIndex];Xe&&Xe.visible&&p.push(b,oe,Xe,O,ze.z,Te)}}else me.visible&&p.push(b,oe,me,O,ze.z,null)}}const J=b.children;for(let oe=0,me=J.length;oe<me;oe++)rr(J[oe],U,O,H)}function uo(b,U,O,H){const F=b.opaque,J=b.transmissive,oe=b.transparent;f.setupLightsView(O),ee===!0&&Q.setGlobalState(x.clippingPlanes,O),H&&xe.viewport(P.copy(H)),F.length>0&&rs(F,U,O),J.length>0&&rs(J,U,O),oe.length>0&&rs(oe,U,O),xe.buffers.depth.setTest(!0),xe.buffers.depth.setMask(!0),xe.buffers.color.setMask(!0),xe.setPolygonOffset(!1)}function fo(b,U,O,H){if((O.isScene===!0?O.overrideMaterial:null)!==null)return;f.state.transmissionRenderTarget[H.id]===void 0&&(f.state.transmissionRenderTarget[H.id]=new ti(1,1,{generateMipmaps:!0,type:he.has("EXT_color_buffer_half_float")||he.has("EXT_color_buffer_float")?es:vn,minFilter:Jn,samples:4,stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,colorSpace:Ye.workingColorSpace}));const J=f.state.transmissionRenderTarget[H.id],oe=H.viewport||P;J.setSize(oe.z*x.transmissionResolutionScale,oe.w*x.transmissionResolutionScale);const me=x.getRenderTarget();x.setRenderTarget(J),x.getClearColor(X),Y=x.getClearAlpha(),Y<1&&x.setClearColor(16777215,.5),x.clear(),Ge&&Ee.render(O);const ve=x.toneMapping;x.toneMapping=Cn;const Pe=H.viewport;if(H.viewport!==void 0&&(H.viewport=void 0),f.setupLightsView(H),ee===!0&&Q.setGlobalState(x.clippingPlanes,H),rs(b,O,H),R.updateMultisampleRenderTarget(J),R.updateRenderTargetMipmap(J),he.has("WEBGL_multisampled_render_to_texture")===!1){let Le=!1;for(let Te=0,Xe=U.length;Te<Xe;Te++){const Ze=U[Te],ut=Ze.object,ht=Ze.geometry,$e=Ze.material,Re=Ze.group;if($e.side===Lt&&ut.layers.test(H.layers)){const Mt=$e.side;$e.side=At,$e.needsUpdate=!0,po(ut,O,H,ht,$e,Re),$e.side=Mt,$e.needsUpdate=!0,Le=!0}}Le===!0&&(R.updateMultisampleRenderTarget(J),R.updateRenderTargetMipmap(J))}x.setRenderTarget(me),x.setClearColor(X,Y),Pe!==void 0&&(H.viewport=Pe),x.toneMapping=ve}function rs(b,U,O){const H=U.isScene===!0?U.overrideMaterial:null;for(let F=0,J=b.length;F<J;F++){const oe=b[F],me=oe.object,ve=oe.geometry,Pe=H===null?oe.material:H,Le=oe.group;me.layers.test(O.layers)&&po(me,U,O,ve,Pe,Le)}}function po(b,U,O,H,F,J){b.onBeforeRender(x,U,O,H,F,J),b.modelViewMatrix.multiplyMatrices(O.matrixWorldInverse,b.matrixWorld),b.normalMatrix.getNormalMatrix(b.modelViewMatrix),F.onBeforeRender(x,U,O,H,b,J),F.transparent===!0&&F.side===Lt&&F.forceSinglePass===!1?(F.side=At,F.needsUpdate=!0,x.renderBufferDirect(O,U,H,F,b,J),F.side=Dn,F.needsUpdate=!0,x.renderBufferDirect(O,U,H,F,b,J),F.side=Lt):x.renderBufferDirect(O,U,H,F,b,J),b.onAfterRender(x,U,O,H,F,J)}function as(b,U,O){U.isScene!==!0&&(U=st);const H=ge.get(b),F=f.state.lights,J=f.state.shadowsArray,oe=F.state.version,me=Se.getParameters(b,F.state,J,U,O),ve=Se.getProgramCacheKey(me);let Pe=H.programs;H.environment=b.isMeshStandardMaterial?U.environment:null,H.fog=U.fog,H.envMap=(b.isMeshStandardMaterial?N:S).get(b.envMap||H.environment),H.envMapRotation=H.environment!==null&&b.envMap===null?U.environmentRotation:b.envMapRotation,Pe===void 0&&(b.addEventListener("dispose",Fe),Pe=new Map,H.programs=Pe);let Le=Pe.get(ve);if(Le!==void 0){if(H.currentProgram===Le&&H.lightsStateVersion===oe)return go(b,me),Le}else me.uniforms=Se.getUniforms(b),b.onBeforeCompile(me,x),Le=Se.acquireProgram(me,ve),Pe.set(ve,Le),H.uniforms=me.uniforms;const Te=H.uniforms;return(!b.isShaderMaterial&&!b.isRawShaderMaterial||b.clipping===!0)&&(Te.clippingPlanes=Q.uniform),go(b,me),H.needsLights=zc(b),H.lightsStateVersion=oe,H.needsLights&&(Te.ambientLightColor.value=F.state.ambient,Te.lightProbe.value=F.state.probe,Te.directionalLights.value=F.state.directional,Te.directionalLightShadows.value=F.state.directionalShadow,Te.spotLights.value=F.state.spot,Te.spotLightShadows.value=F.state.spotShadow,Te.rectAreaLights.value=F.state.rectArea,Te.ltc_1.value=F.state.rectAreaLTC1,Te.ltc_2.value=F.state.rectAreaLTC2,Te.pointLights.value=F.state.point,Te.pointLightShadows.value=F.state.pointShadow,Te.hemisphereLights.value=F.state.hemi,Te.directionalShadowMap.value=F.state.directionalShadowMap,Te.directionalShadowMatrix.value=F.state.directionalShadowMatrix,Te.spotShadowMap.value=F.state.spotShadowMap,Te.spotLightMatrix.value=F.state.spotLightMatrix,Te.spotLightMap.value=F.state.spotLightMap,Te.pointShadowMap.value=F.state.pointShadowMap,Te.pointShadowMatrix.value=F.state.pointShadowMatrix),H.currentProgram=Le,H.uniformsList=null,Le}function mo(b){if(b.uniformsList===null){const U=b.currentProgram.getUniforms();b.uniformsList=Ws.seqWithValue(U.seq,b.uniforms)}return b.uniformsList}function go(b,U){const O=ge.get(b);O.outputColorSpace=U.outputColorSpace,O.batching=U.batching,O.batchingColor=U.batchingColor,O.instancing=U.instancing,O.instancingColor=U.instancingColor,O.instancingMorph=U.instancingMorph,O.skinning=U.skinning,O.morphTargets=U.morphTargets,O.morphNormals=U.morphNormals,O.morphColors=U.morphColors,O.morphTargetsCount=U.morphTargetsCount,O.numClippingPlanes=U.numClippingPlanes,O.numIntersection=U.numClipIntersection,O.vertexAlphas=U.vertexAlphas,O.vertexTangents=U.vertexTangents,O.toneMapping=U.toneMapping}function Oc(b,U,O,H,F){U.isScene!==!0&&(U=st),R.resetTextureUnits();const J=U.fog,oe=H.isMeshStandardMaterial?U.environment:null,me=C===null?x.outputColorSpace:C.isXRRenderTarget===!0?C.texture.colorSpace:Di,ve=(H.isMeshStandardMaterial?N:S).get(H.envMap||oe),Pe=H.vertexColors===!0&&!!O.attributes.color&&O.attributes.color.itemSize===4,Le=!!O.attributes.tangent&&(!!H.normalMap||H.anisotropy>0),Te=!!O.morphAttributes.position,Xe=!!O.morphAttributes.normal,Ze=!!O.morphAttributes.color;let ut=Cn;H.toneMapped&&(C===null||C.isXRRenderTarget===!0)&&(ut=x.toneMapping);const ht=O.morphAttributes.position||O.morphAttributes.normal||O.morphAttributes.color,$e=ht!==void 0?ht.length:0,Re=ge.get(H),Mt=f.state.lights;if(ee===!0&&(ye===!0||b!==M)){const Rt=b===M&&H.id===E;Q.setState(H,b,Rt)}let Ke=!1;H.version===Re.__version?(Re.needsLights&&Re.lightsStateVersion!==Mt.state.version||Re.outputColorSpace!==me||F.isBatchedMesh&&Re.batching===!1||!F.isBatchedMesh&&Re.batching===!0||F.isBatchedMesh&&Re.batchingColor===!0&&F.colorTexture===null||F.isBatchedMesh&&Re.batchingColor===!1&&F.colorTexture!==null||F.isInstancedMesh&&Re.instancing===!1||!F.isInstancedMesh&&Re.instancing===!0||F.isSkinnedMesh&&Re.skinning===!1||!F.isSkinnedMesh&&Re.skinning===!0||F.isInstancedMesh&&Re.instancingColor===!0&&F.instanceColor===null||F.isInstancedMesh&&Re.instancingColor===!1&&F.instanceColor!==null||F.isInstancedMesh&&Re.instancingMorph===!0&&F.morphTexture===null||F.isInstancedMesh&&Re.instancingMorph===!1&&F.morphTexture!==null||Re.envMap!==ve||H.fog===!0&&Re.fog!==J||Re.numClippingPlanes!==void 0&&(Re.numClippingPlanes!==Q.numPlanes||Re.numIntersection!==Q.numIntersection)||Re.vertexAlphas!==Pe||Re.vertexTangents!==Le||Re.morphTargets!==Te||Re.morphNormals!==Xe||Re.morphColors!==Ze||Re.toneMapping!==ut||Re.morphTargetsCount!==$e)&&(Ke=!0):(Ke=!0,Re.__version=H.version);let qt=Re.currentProgram;Ke===!0&&(qt=as(H,U,F));let ii=!1,Ft=!1,ki=!1;const ot=qt.getUniforms(),Ot=Re.uniforms;if(xe.useProgram(qt.program)&&(ii=!0,Ft=!0,ki=!0),H.id!==E&&(E=H.id,Ft=!0),ii||M!==b){xe.buffers.depth.getReversed()?(ie.copy(b.projectionMatrix),nd(ie),id(ie),ot.setValue(L,"projectionMatrix",ie)):ot.setValue(L,"projectionMatrix",b.projectionMatrix),ot.setValue(L,"viewMatrix",b.matrixWorldInverse);const It=ot.map.cameraPosition;It!==void 0&&It.setValue(L,Ae.setFromMatrixPosition(b.matrixWorld)),Ce.logarithmicDepthBuffer&&ot.setValue(L,"logDepthBufFC",2/(Math.log(b.far+1)/Math.LN2)),(H.isMeshPhongMaterial||H.isMeshToonMaterial||H.isMeshLambertMaterial||H.isMeshBasicMaterial||H.isMeshStandardMaterial||H.isShaderMaterial)&&ot.setValue(L,"isOrthographic",b.isOrthographicCamera===!0),M!==b&&(M=b,Ft=!0,ki=!0)}if(F.isSkinnedMesh){ot.setOptional(L,F,"bindMatrix"),ot.setOptional(L,F,"bindMatrixInverse");const Rt=F.skeleton;Rt&&(Rt.boneTexture===null&&Rt.computeBoneTexture(),ot.setValue(L,"boneTexture",Rt.boneTexture,R))}F.isBatchedMesh&&(ot.setOptional(L,F,"batchingTexture"),ot.setValue(L,"batchingTexture",F._matricesTexture,R),ot.setOptional(L,F,"batchingIdTexture"),ot.setValue(L,"batchingIdTexture",F._indirectTexture,R),ot.setOptional(L,F,"batchingColorTexture"),F._colorsTexture!==null&&ot.setValue(L,"batchingColorTexture",F._colorsTexture,R));const Bt=O.morphAttributes;if((Bt.position!==void 0||Bt.normal!==void 0||Bt.color!==void 0)&&Me.update(F,O,qt),(Ft||Re.receiveShadow!==F.receiveShadow)&&(Re.receiveShadow=F.receiveShadow,ot.setValue(L,"receiveShadow",F.receiveShadow)),H.isMeshGouraudMaterial&&H.envMap!==null&&(Ot.envMap.value=ve,Ot.flipEnvMap.value=ve.isCubeTexture&&ve.isRenderTargetTexture===!1?-1:1),H.isMeshStandardMaterial&&H.envMap===null&&U.environment!==null&&(Ot.envMapIntensity.value=U.environmentIntensity),Ft&&(ot.setValue(L,"toneMappingExposure",x.toneMappingExposure),Re.needsLights&&Bc(Ot,ki),J&&H.fog===!0&&re.refreshFogUniforms(Ot,J),re.refreshMaterialUniforms(Ot,H,V,Z,f.state.transmissionRenderTarget[b.id]),Ws.upload(L,mo(Re),Ot,R)),H.isShaderMaterial&&H.uniformsNeedUpdate===!0&&(Ws.upload(L,mo(Re),Ot,R),H.uniformsNeedUpdate=!1),H.isSpriteMaterial&&ot.setValue(L,"center",F.center),ot.setValue(L,"modelViewMatrix",F.modelViewMatrix),ot.setValue(L,"normalMatrix",F.normalMatrix),ot.setValue(L,"modelMatrix",F.matrixWorld),H.isShaderMaterial||H.isRawShaderMaterial){const Rt=H.uniformsGroups;for(let It=0,ar=Rt.length;It<ar;It++){const Fn=Rt[It];D.update(Fn,qt),D.bind(Fn,qt)}}return qt}function Bc(b,U){b.ambientLightColor.needsUpdate=U,b.lightProbe.needsUpdate=U,b.directionalLights.needsUpdate=U,b.directionalLightShadows.needsUpdate=U,b.pointLights.needsUpdate=U,b.pointLightShadows.needsUpdate=U,b.spotLights.needsUpdate=U,b.spotLightShadows.needsUpdate=U,b.rectAreaLights.needsUpdate=U,b.hemisphereLights.needsUpdate=U}function zc(b){return b.isMeshLambertMaterial||b.isMeshToonMaterial||b.isMeshPhongMaterial||b.isMeshStandardMaterial||b.isShadowMaterial||b.isShaderMaterial&&b.lights===!0}this.getActiveCubeFace=function(){return w},this.getActiveMipmapLevel=function(){return A},this.getRenderTarget=function(){return C},this.setRenderTargetTextures=function(b,U,O){ge.get(b.texture).__webglTexture=U,ge.get(b.depthTexture).__webglTexture=O;const H=ge.get(b);H.__hasExternalTextures=!0,H.__autoAllocateDepthBuffer=O===void 0,H.__autoAllocateDepthBuffer||he.has("WEBGL_multisampled_render_to_texture")===!0&&(console.warn("THREE.WebGLRenderer: Render-to-texture extension was disabled because an external texture was provided"),H.__useRenderToTexture=!1)},this.setRenderTargetFramebuffer=function(b,U){const O=ge.get(b);O.__webglFramebuffer=U,O.__useDefaultFramebuffer=U===void 0};const Hc=L.createFramebuffer();this.setRenderTarget=function(b,U=0,O=0){C=b,w=U,A=O;let H=!0,F=null,J=!1,oe=!1;if(b){const ve=ge.get(b);if(ve.__useDefaultFramebuffer!==void 0)xe.bindFramebuffer(L.FRAMEBUFFER,null),H=!1;else if(ve.__webglFramebuffer===void 0)R.setupRenderTarget(b);else if(ve.__hasExternalTextures)R.rebindTextures(b,ge.get(b.texture).__webglTexture,ge.get(b.depthTexture).__webglTexture);else if(b.depthBuffer){const Te=b.depthTexture;if(ve.__boundDepthTexture!==Te){if(Te!==null&&ge.has(Te)&&(b.width!==Te.image.width||b.height!==Te.image.height))throw new Error("WebGLRenderTarget: Attached DepthTexture is initialized to the incorrect size.");R.setupDepthRenderbuffer(b)}}const Pe=b.texture;(Pe.isData3DTexture||Pe.isDataArrayTexture||Pe.isCompressedArrayTexture)&&(oe=!0);const Le=ge.get(b).__webglFramebuffer;b.isWebGLCubeRenderTarget?(Array.isArray(Le[U])?F=Le[U][O]:F=Le[U],J=!0):b.samples>0&&R.useMultisampledRTT(b)===!1?F=ge.get(b).__webglMultisampledFramebuffer:Array.isArray(Le)?F=Le[O]:F=Le,P.copy(b.viewport),B.copy(b.scissor),z=b.scissorTest}else P.copy(be).multiplyScalar(V).floor(),B.copy(Ue).multiplyScalar(V).floor(),z=je;if(O!==0&&(F=Hc),xe.bindFramebuffer(L.FRAMEBUFFER,F)&&H&&xe.drawBuffers(b,F),xe.viewport(P),xe.scissor(B),xe.setScissorTest(z),J){const ve=ge.get(b.texture);L.framebufferTexture2D(L.FRAMEBUFFER,L.COLOR_ATTACHMENT0,L.TEXTURE_CUBE_MAP_POSITIVE_X+U,ve.__webglTexture,O)}else if(oe){const ve=ge.get(b.texture),Pe=U;L.framebufferTextureLayer(L.FRAMEBUFFER,L.COLOR_ATTACHMENT0,ve.__webglTexture,O,Pe)}else if(b!==null&&O!==0){const ve=ge.get(b.texture);L.framebufferTexture2D(L.FRAMEBUFFER,L.COLOR_ATTACHMENT0,L.TEXTURE_2D,ve.__webglTexture,O)}E=-1},this.readRenderTargetPixels=function(b,U,O,H,F,J,oe){if(!(b&&b.isWebGLRenderTarget)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let me=ge.get(b).__webglFramebuffer;if(b.isWebGLCubeRenderTarget&&oe!==void 0&&(me=me[oe]),me){xe.bindFramebuffer(L.FRAMEBUFFER,me);try{const ve=b.texture,Pe=ve.format,Le=ve.type;if(!Ce.textureFormatReadable(Pe)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(!Ce.textureTypeReadable(Le)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}U>=0&&U<=b.width-H&&O>=0&&O<=b.height-F&&L.readPixels(U,O,H,F,Oe.convert(Pe),Oe.convert(Le),J)}finally{const ve=C!==null?ge.get(C).__webglFramebuffer:null;xe.bindFramebuffer(L.FRAMEBUFFER,ve)}}},this.readRenderTargetPixelsAsync=async function(b,U,O,H,F,J,oe){if(!(b&&b.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let me=ge.get(b).__webglFramebuffer;if(b.isWebGLCubeRenderTarget&&oe!==void 0&&(me=me[oe]),me){const ve=b.texture,Pe=ve.format,Le=ve.type;if(!Ce.textureFormatReadable(Pe))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(!Ce.textureTypeReadable(Le))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");if(U>=0&&U<=b.width-H&&O>=0&&O<=b.height-F){xe.bindFramebuffer(L.FRAMEBUFFER,me);const Te=L.createBuffer();L.bindBuffer(L.PIXEL_PACK_BUFFER,Te),L.bufferData(L.PIXEL_PACK_BUFFER,J.byteLength,L.STREAM_READ),L.readPixels(U,O,H,F,Oe.convert(Pe),Oe.convert(Le),0);const Xe=C!==null?ge.get(C).__webglFramebuffer:null;xe.bindFramebuffer(L.FRAMEBUFFER,Xe);const Ze=L.fenceSync(L.SYNC_GPU_COMMANDS_COMPLETE,0);return L.flush(),await td(L,Ze,4),L.bindBuffer(L.PIXEL_PACK_BUFFER,Te),L.getBufferSubData(L.PIXEL_PACK_BUFFER,0,J),L.deleteBuffer(Te),L.deleteSync(Ze),J}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")}},this.copyFramebufferToTexture=function(b,U=null,O=0){b.isTexture!==!0&&(Si("WebGLRenderer: copyFramebufferToTexture function signature has changed."),U=arguments[0]||null,b=arguments[1]);const H=Math.pow(2,-O),F=Math.floor(b.image.width*H),J=Math.floor(b.image.height*H),oe=U!==null?U.x:0,me=U!==null?U.y:0;R.setTexture2D(b,0),L.copyTexSubImage2D(L.TEXTURE_2D,O,0,0,oe,me,F,J),xe.unbindTexture()};const Vc=L.createFramebuffer(),Gc=L.createFramebuffer();this.copyTextureToTexture=function(b,U,O=null,H=null,F=0,J=null){b.isTexture!==!0&&(Si("WebGLRenderer: copyTextureToTexture function signature has changed."),H=arguments[0]||null,b=arguments[1],U=arguments[2],J=arguments[3]||0,O=null),J===null&&(F!==0?(Si("WebGLRenderer: copyTextureToTexture function signature has changed to support src and dst mipmap levels."),J=F,F=0):J=0);let oe,me,ve,Pe,Le,Te,Xe,Ze,ut;const ht=b.isCompressedTexture?b.mipmaps[J]:b.image;if(O!==null)oe=O.max.x-O.min.x,me=O.max.y-O.min.y,ve=O.isBox3?O.max.z-O.min.z:1,Pe=O.min.x,Le=O.min.y,Te=O.isBox3?O.min.z:0;else{const Bt=Math.pow(2,-F);oe=Math.floor(ht.width*Bt),me=Math.floor(ht.height*Bt),b.isDataArrayTexture?ve=ht.depth:b.isData3DTexture?ve=Math.floor(ht.depth*Bt):ve=1,Pe=0,Le=0,Te=0}H!==null?(Xe=H.x,Ze=H.y,ut=H.z):(Xe=0,Ze=0,ut=0);const $e=Oe.convert(U.format),Re=Oe.convert(U.type);let Mt;U.isData3DTexture?(R.setTexture3D(U,0),Mt=L.TEXTURE_3D):U.isDataArrayTexture||U.isCompressedArrayTexture?(R.setTexture2DArray(U,0),Mt=L.TEXTURE_2D_ARRAY):(R.setTexture2D(U,0),Mt=L.TEXTURE_2D),L.pixelStorei(L.UNPACK_FLIP_Y_WEBGL,U.flipY),L.pixelStorei(L.UNPACK_PREMULTIPLY_ALPHA_WEBGL,U.premultiplyAlpha),L.pixelStorei(L.UNPACK_ALIGNMENT,U.unpackAlignment);const Ke=L.getParameter(L.UNPACK_ROW_LENGTH),qt=L.getParameter(L.UNPACK_IMAGE_HEIGHT),ii=L.getParameter(L.UNPACK_SKIP_PIXELS),Ft=L.getParameter(L.UNPACK_SKIP_ROWS),ki=L.getParameter(L.UNPACK_SKIP_IMAGES);L.pixelStorei(L.UNPACK_ROW_LENGTH,ht.width),L.pixelStorei(L.UNPACK_IMAGE_HEIGHT,ht.height),L.pixelStorei(L.UNPACK_SKIP_PIXELS,Pe),L.pixelStorei(L.UNPACK_SKIP_ROWS,Le),L.pixelStorei(L.UNPACK_SKIP_IMAGES,Te);const ot=b.isDataArrayTexture||b.isData3DTexture,Ot=U.isDataArrayTexture||U.isData3DTexture;if(b.isDepthTexture){const Bt=ge.get(b),Rt=ge.get(U),It=ge.get(Bt.__renderTarget),ar=ge.get(Rt.__renderTarget);xe.bindFramebuffer(L.READ_FRAMEBUFFER,It.__webglFramebuffer),xe.bindFramebuffer(L.DRAW_FRAMEBUFFER,ar.__webglFramebuffer);for(let Fn=0;Fn<ve;Fn++)ot&&(L.framebufferTextureLayer(L.READ_FRAMEBUFFER,L.COLOR_ATTACHMENT0,ge.get(b).__webglTexture,F,Te+Fn),L.framebufferTextureLayer(L.DRAW_FRAMEBUFFER,L.COLOR_ATTACHMENT0,ge.get(U).__webglTexture,J,ut+Fn)),L.blitFramebuffer(Pe,Le,oe,me,Xe,Ze,oe,me,L.DEPTH_BUFFER_BIT,L.NEAREST);xe.bindFramebuffer(L.READ_FRAMEBUFFER,null),xe.bindFramebuffer(L.DRAW_FRAMEBUFFER,null)}else if(F!==0||b.isRenderTargetTexture||ge.has(b)){const Bt=ge.get(b),Rt=ge.get(U);xe.bindFramebuffer(L.READ_FRAMEBUFFER,Vc),xe.bindFramebuffer(L.DRAW_FRAMEBUFFER,Gc);for(let It=0;It<ve;It++)ot?L.framebufferTextureLayer(L.READ_FRAMEBUFFER,L.COLOR_ATTACHMENT0,Bt.__webglTexture,F,Te+It):L.framebufferTexture2D(L.READ_FRAMEBUFFER,L.COLOR_ATTACHMENT0,L.TEXTURE_2D,Bt.__webglTexture,F),Ot?L.framebufferTextureLayer(L.DRAW_FRAMEBUFFER,L.COLOR_ATTACHMENT0,Rt.__webglTexture,J,ut+It):L.framebufferTexture2D(L.DRAW_FRAMEBUFFER,L.COLOR_ATTACHMENT0,L.TEXTURE_2D,Rt.__webglTexture,J),F!==0?L.blitFramebuffer(Pe,Le,oe,me,Xe,Ze,oe,me,L.COLOR_BUFFER_BIT,L.NEAREST):Ot?L.copyTexSubImage3D(Mt,J,Xe,Ze,ut+It,Pe,Le,oe,me):L.copyTexSubImage2D(Mt,J,Xe,Ze,Pe,Le,oe,me);xe.bindFramebuffer(L.READ_FRAMEBUFFER,null),xe.bindFramebuffer(L.DRAW_FRAMEBUFFER,null)}else Ot?b.isDataTexture||b.isData3DTexture?L.texSubImage3D(Mt,J,Xe,Ze,ut,oe,me,ve,$e,Re,ht.data):U.isCompressedArrayTexture?L.compressedTexSubImage3D(Mt,J,Xe,Ze,ut,oe,me,ve,$e,ht.data):L.texSubImage3D(Mt,J,Xe,Ze,ut,oe,me,ve,$e,Re,ht):b.isDataTexture?L.texSubImage2D(L.TEXTURE_2D,J,Xe,Ze,oe,me,$e,Re,ht.data):b.isCompressedTexture?L.compressedTexSubImage2D(L.TEXTURE_2D,J,Xe,Ze,ht.width,ht.height,$e,ht.data):L.texSubImage2D(L.TEXTURE_2D,J,Xe,Ze,oe,me,$e,Re,ht);L.pixelStorei(L.UNPACK_ROW_LENGTH,Ke),L.pixelStorei(L.UNPACK_IMAGE_HEIGHT,qt),L.pixelStorei(L.UNPACK_SKIP_PIXELS,ii),L.pixelStorei(L.UNPACK_SKIP_ROWS,Ft),L.pixelStorei(L.UNPACK_SKIP_IMAGES,ki),J===0&&U.generateMipmaps&&L.generateMipmap(Mt),xe.unbindTexture()},this.copyTextureToTexture3D=function(b,U,O=null,H=null,F=0){return b.isTexture!==!0&&(Si("WebGLRenderer: copyTextureToTexture3D function signature has changed."),O=arguments[0]||null,H=arguments[1]||null,b=arguments[2],U=arguments[3],F=arguments[4]||0),Si('WebGLRenderer: copyTextureToTexture3D function has been deprecated. Use "copyTextureToTexture" instead.'),this.copyTextureToTexture(b,U,O,H,F)},this.initRenderTarget=function(b){ge.get(b).__webglFramebuffer===void 0&&R.setupRenderTarget(b)},this.initTexture=function(b){b.isCubeTexture?R.setTextureCube(b,0):b.isData3DTexture?R.setTexture3D(b,0):b.isDataArrayTexture||b.isCompressedArrayTexture?R.setTexture2DArray(b,0):R.setTexture2D(b,0),xe.unbindTexture()},this.resetState=function(){w=0,A=0,C=null,xe.reset(),nt.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return mn}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;const t=this.getContext();t.drawingBufferColorspace=Ye._getDrawingBufferColorSpace(e),t.unpackColorSpace=Ye._getUnpackColorSpace()}}const it={moveSpeed:6,blockingMoveMultiplier:.55,dodgeSpeed:12,dodgeDuration:.28,maxHealth:100,maxStamina:100,staminaRegenRate:18,attackDamage:28,attackRange:2.6,attackCenterForwardOffset:1.1,attackCooldown:.45,attackStaminaCost:14,blockMitigationRatio:.72,blockStaminaCost:8,dodgeStaminaCost:16,radius:.55,spawnPosition:{x:0,z:0}},Ut={defaultDistance:5.5,minDistance:2.8,maxDistance:12,defaultPitchDeg:18,minPitchDeg:-15,maxPitchDeg:65,sensitivity:.16,targetHeightOffset:1.4,zoomStep:.65},St={abandonDistance:42,worldHalfExtent:96,studyArenaRadius:24,studyBlockEncounters:6,studyRestBreakSeconds:30,studyBlockRegions:["northern_forest","ancient_ruins","rocky_mountains"],commanderAuraRadius:11,commanderDamageBuff:.2,enemyRadius:.6},Xs=[{zoneId:"Zone_NorthernForest",regionId:"northern_forest",label:"Northern Forest",center:{x:20,z:20},triggerRadius:7,accentHex:3462041},{zoneId:"Zone_RockyMountains",regionId:"rocky_mountains",label:"Rocky Mountains",center:{x:60,z:40},triggerRadius:7,accentHex:9741240},{zoneId:"Zone_AncientRuins",regionId:"ancient_ruins",label:"Ancient Ruins",center:{x:-40,z:45},triggerRadius:7,accentHex:10980346},{zoneId:"Zone_VillageOutskirts",regionId:"village_outskirts",label:"Village Outskirts",center:{x:5,z:-35},triggerRadius:7,accentHex:16498468}],Il={player:{hex:2217197,css:"#21d4ed",modelFile:"Player_Adventurer.obj",overheadY:2.15,scale:1},scout:{hex:16436244,css:"#facc14",modelFile:"Enemy_Scout.obj",overheadY:2.3,scale:1},guard:{hex:3900149,css:"#3b82f5",modelFile:"Enemy_Guard.obj",overheadY:2.3,scale:1},elite:{hex:16406815,css:"#fa591f",modelFile:"Enemy_Elite.obj",overheadY:2.55,scale:1},commander:{hex:14239216,css:"#d945f0",modelFile:"Enemy_Commander.obj",overheadY:2.85,scale:1}};function Zi(s,e,t,n){for(let i=0;i<e.length;i++){const r=e[i],a=s.x-r.x,o=s.z-r.z,l=s.radius+r.radius,c=a*a+o*o;if(c<l*l)if(c<1e-8)s.x+=l;else{const h=Math.sqrt(c),d=l-h;s.x+=a/h*d,s.z+=o/h*d}}if(n){const i=s.x-n.x,r=s.z-n.z,a=Math.max(2,n.radius-s.radius),o=i*i+r*r;if(o>a*a){const l=Math.sqrt(o);s.x=n.x+i/l*a,s.z=n.z+r/l*a}}else{const i=Math.max(5,t-s.radius);s.x>i&&(s.x=i),s.x<-i&&(s.x=-i),s.z>i&&(s.z=i),s.z<-i&&(s.z=-i)}}function Ul(s,e,t=.5){const n=s.x-e.x,i=s.z-e.z,r=s.radius+e.radius,a=n*n+i*i;if(a<r*r){const o=a<1e-8?1:n/Math.sqrt(a),l=a<1e-8?0:i/Math.sqrt(a),c=r-Math.sqrt(Math.max(a,0));s.x+=o*c*t,s.z+=l*c*t,e.x-=o*c*(1-t),e.z-=l*c*(1-t)}}function Tg(s,e,t,n,i,r,a){const o=t-s,l=n-e,c=o*o+l*l;if(c<1e-6)return i;let h=i;for(let d=0;d<a.length;d++){const u=a[d];if(u.height<1.6)continue;const m=Math.max(0,Math.min(1,((u.x-s)*o+(u.z-e)*l)/c)),_=s+o*m,v=e+l*m,p=u.x-_,f=u.z-v,g=u.radius+.35;if(p*p+f*f<g*g){const y=Math.max(r,m*i-g*.5);y<h&&(h=y)}}return h}function qs(s,e){let t=(s-e)%(Math.PI*2);return t>Math.PI&&(t-=Math.PI*2),t<-Math.PI&&(t+=Math.PI*2),t}function Zn(s,e){const t=Math.hypot(s,e);return t<1e-6?{x:0,z:0,len:0}:{x:s/t,z:e/t,len:t}}class Ag{constructor(e,t){this.camera=e,this.domElement=t,this.onMouseMoveBound=n=>this.handleMouseMove(n),this.onMouseDownBound=n=>this.handleMouseDown(n),this.onMouseUpBound=()=>{this.isDragging=!1},this.onWheelBound=n=>this.handleWheel(n),this.onPointerLockChangeBound=()=>{this.isPointerLocked=document.pointerLockElement===this.domElement}}yawRad=0;pitchDeg=Ut.defaultPitchDeg;distance=Ut.defaultDistance;smoothPos=new I(0,3.2,-5.5);smoothTarget=new I(0,Ut.targetHeightOffset,0);initialized=!1;isPointerLocked=!1;isDragging=!1;lastDragX=0;lastDragY=0;onMouseMoveBound;onMouseDownBound;onMouseUpBound;onWheelBound;onPointerLockChangeBound;active=!1;attach(){window.addEventListener("mousemove",this.onMouseMoveBound),this.domElement.addEventListener("mousedown",this.onMouseDownBound),window.addEventListener("mouseup",this.onMouseUpBound),this.domElement.addEventListener("wheel",this.onWheelBound,{passive:!0}),document.addEventListener("pointerlockchange",this.onPointerLockChangeBound)}detach(){window.removeEventListener("mousemove",this.onMouseMoveBound),this.domElement.removeEventListener("mousedown",this.onMouseDownBound),window.removeEventListener("mouseup",this.onMouseUpBound),this.domElement.removeEventListener("wheel",this.onWheelBound),document.removeEventListener("pointerlockchange",this.onPointerLockChangeBound),this.unlockPointer()}requestPointerLock(){try{if(document.pointerLockElement!==this.domElement&&typeof this.domElement.requestPointerLock=="function"){const e=this.domElement.requestPointerLock();e&&typeof e.catch=="function"&&e.catch(()=>{})}}catch{}}unlockPointer(){try{document.pointerLockElement===this.domElement&&document.exitPointerLock()}catch{}this.isPointerLocked=!1,this.isDragging=!1}reset(e=0){this.yawRad=e,this.pitchDeg=Ut.defaultPitchDeg,this.distance=Ut.defaultDistance,this.initialized=!1}get locked(){return this.isPointerLocked}getForwardXZ(){return{x:Math.sin(this.yawRad),z:Math.cos(this.yawRad)}}getRightXZ(){return{x:-Math.cos(this.yawRad),z:Math.sin(this.yawRad)}}handleMouseMove(e){if(!this.active)return;let t=0,n=0;if(this.isPointerLocked)t=e.movementX,n=e.movementY;else if(this.isDragging)t=e.clientX-this.lastDragX,n=e.clientY-this.lastDragY,this.lastDragX=e.clientX,this.lastDragY=e.clientY;else return;const i=Ut.sensitivity*Math.PI/180;this.yawRad-=t*i,this.pitchDeg=Math.max(Ut.minPitchDeg,Math.min(Ut.maxPitchDeg,this.pitchDeg+n*Ut.sensitivity))}handleMouseDown(e){this.active&&(e.button===1||e.button===2&&!this.isPointerLocked)&&(this.isDragging=!0,this.lastDragX=e.clientX,this.lastDragY=e.clientY)}handleWheel(e){if(!this.active)return;const t=Math.sign(e.deltaY);this.distance=Math.max(Ut.minDistance,Math.min(Ut.maxDistance,this.distance+t*Ut.zoomStep))}update(e,t,n,i,r,a=0){const o=this.pitchDeg*Math.PI/180,l=t,c=n+Ut.targetHeightOffset,h=i,d=Math.cos(o)*this.distance,u=l-Math.sin(this.yawRad)*d,m=h-Math.cos(this.yawRad)*d,_=Tg(l,h,u,m,this.distance,Ut.minDistance,r),v=Math.cos(o)*_,p=l-Math.sin(this.yawRad)*v,f=Math.max(.65,c+Math.sin(o)*_),g=h-Math.cos(this.yawRad)*v;if(!this.initialized)this.smoothPos.set(p,f,g),this.smoothTarget.set(l,c,h),this.initialized=!0;else{const T=1-Math.exp(-16*e);this.smoothPos.lerp(new I(p,f,g),T),this.smoothTarget.lerp(new I(l,c,h),T)}const y=a>0?(Math.random()-.5)*a:0,x=a>0?(Math.random()-.5)*a:0;this.camera.position.set(this.smoothPos.x+y,this.smoothPos.y+x,this.smoothPos.z),this.camera.lookAt(this.smoothTarget)}}const Rg=/^[og]\s*(.+)?/,Cg=/^mtllib /,Pg=/^usemtl /,Lg=/^usemap /,Fl=/\s+/,Nl=new I,Xr=new I,kl=new I,Ol=new I,Ht=new I,Ns=new ke;function Dg(){const s={objects:[],object:{},vertices:[],normals:[],colors:[],uvs:[],materials:{},materialLibraries:[],startObject:function(e,t){if(this.object&&this.object.fromDeclaration===!1){this.object.name=e,this.object.fromDeclaration=t!==!1;return}const n=this.object&&typeof this.object.currentMaterial=="function"?this.object.currentMaterial():void 0;if(this.object&&typeof this.object._finalize=="function"&&this.object._finalize(!0),this.object={name:e||"",fromDeclaration:t!==!1,geometry:{vertices:[],normals:[],colors:[],uvs:[],hasUVIndices:!1},materials:[],smooth:!0,startMaterial:function(i,r){const a=this._finalize(!1);a&&(a.inherited||a.groupCount<=0)&&this.materials.splice(a.index,1);const o={index:this.materials.length,name:i||"",mtllib:Array.isArray(r)&&r.length>0?r[r.length-1]:"",smooth:a!==void 0?a.smooth:this.smooth,groupStart:a!==void 0?a.groupEnd:0,groupEnd:-1,groupCount:-1,inherited:!1,clone:function(l){const c={index:typeof l=="number"?l:this.index,name:this.name,mtllib:this.mtllib,smooth:this.smooth,groupStart:0,groupEnd:-1,groupCount:-1,inherited:!1};return c.clone=this.clone.bind(c),c}};return this.materials.push(o),o},currentMaterial:function(){if(this.materials.length>0)return this.materials[this.materials.length-1]},_finalize:function(i){const r=this.currentMaterial();if(r&&r.groupEnd===-1&&(r.groupEnd=this.geometry.vertices.length/3,r.groupCount=r.groupEnd-r.groupStart,r.inherited=!1),i&&this.materials.length>1)for(let a=this.materials.length-1;a>=0;a--)this.materials[a].groupCount<=0&&this.materials.splice(a,1);return i&&this.materials.length===0&&this.materials.push({name:"",smooth:this.smooth}),r}},n&&n.name&&typeof n.clone=="function"){const i=n.clone(0);i.inherited=!0,this.object.materials.push(i)}this.objects.push(this.object)},finalize:function(){this.object&&typeof this.object._finalize=="function"&&this.object._finalize(!0)},parseVertexIndex:function(e,t){const n=parseInt(e,10);return(n>=0?n-1:n+t/3)*3},parseNormalIndex:function(e,t){const n=parseInt(e,10);return(n>=0?n-1:n+t/3)*3},parseUVIndex:function(e,t){const n=parseInt(e,10);return(n>=0?n-1:n+t/2)*2},addVertex:function(e,t,n){const i=this.vertices,r=this.object.geometry.vertices;r.push(i[e+0],i[e+1],i[e+2]),r.push(i[t+0],i[t+1],i[t+2]),r.push(i[n+0],i[n+1],i[n+2])},addVertexPoint:function(e){const t=this.vertices;this.object.geometry.vertices.push(t[e+0],t[e+1],t[e+2])},addVertexLine:function(e){const t=this.vertices;this.object.geometry.vertices.push(t[e+0],t[e+1],t[e+2])},addNormal:function(e,t,n){const i=this.normals,r=this.object.geometry.normals;r.push(i[e+0],i[e+1],i[e+2]),r.push(i[t+0],i[t+1],i[t+2]),r.push(i[n+0],i[n+1],i[n+2])},addFaceNormal:function(e,t,n){const i=this.vertices,r=this.object.geometry.normals;Nl.fromArray(i,e),Xr.fromArray(i,t),kl.fromArray(i,n),Ht.subVectors(kl,Xr),Ol.subVectors(Nl,Xr),Ht.cross(Ol),Ht.normalize(),r.push(Ht.x,Ht.y,Ht.z),r.push(Ht.x,Ht.y,Ht.z),r.push(Ht.x,Ht.y,Ht.z)},addColor:function(e,t,n){const i=this.colors,r=this.object.geometry.colors;i[e]!==void 0&&r.push(i[e+0],i[e+1],i[e+2]),i[t]!==void 0&&r.push(i[t+0],i[t+1],i[t+2]),i[n]!==void 0&&r.push(i[n+0],i[n+1],i[n+2])},addUV:function(e,t,n){const i=this.uvs,r=this.object.geometry.uvs;r.push(i[e+0],i[e+1]),r.push(i[t+0],i[t+1]),r.push(i[n+0],i[n+1])},addDefaultUV:function(){const e=this.object.geometry.uvs;e.push(0,0),e.push(0,0),e.push(0,0)},addUVLine:function(e){const t=this.uvs;this.object.geometry.uvs.push(t[e+0],t[e+1])},addFace:function(e,t,n,i,r,a,o,l,c){const h=this.vertices.length;let d=this.parseVertexIndex(e,h),u=this.parseVertexIndex(t,h),m=this.parseVertexIndex(n,h);if(this.addVertex(d,u,m),this.addColor(d,u,m),o!==void 0&&o!==""){const _=this.normals.length;d=this.parseNormalIndex(o,_),u=this.parseNormalIndex(l,_),m=this.parseNormalIndex(c,_),this.addNormal(d,u,m)}else this.addFaceNormal(d,u,m);if(i!==void 0&&i!==""){const _=this.uvs.length;d=this.parseUVIndex(i,_),u=this.parseUVIndex(r,_),m=this.parseUVIndex(a,_),this.addUV(d,u,m),this.object.geometry.hasUVIndices=!0}else this.addDefaultUV()},addPointGeometry:function(e){this.object.geometry.type="Points";const t=this.vertices.length;for(let n=0,i=e.length;n<i;n++){const r=this.parseVertexIndex(e[n],t);this.addVertexPoint(r),this.addColor(r)}},addLineGeometry:function(e,t){this.object.geometry.type="Line";const n=this.vertices.length,i=this.uvs.length;for(let r=0,a=e.length;r<a;r++)this.addVertexLine(this.parseVertexIndex(e[r],n));for(let r=0,a=t.length;r<a;r++)this.addUVLine(this.parseUVIndex(t[r],i))}};return s.startObject("",!1),s}class Ig extends oo{constructor(e){super(e),this.materials=null}load(e,t,n,i){const r=this,a=new kd(this.manager);a.setPath(this.path),a.setRequestHeader(this.requestHeader),a.setWithCredentials(this.withCredentials),a.load(e,function(o){try{t(r.parse(o))}catch(l){i?i(l):console.error(l),r.manager.itemError(e)}},n,i)}setMaterials(e){return this.materials=e,this}parse(e){const t=new Dg;e.indexOf(`\r
`)!==-1&&(e=e.replace(/\r\n/g,`
`)),e.indexOf(`\\
`)!==-1&&(e=e.replace(/\\\n/g,""));const n=e.split(`
`);let i=[];for(let o=0,l=n.length;o<l;o++){const c=n[o].trimStart();if(c.length===0)continue;const h=c.charAt(0);if(h!=="#")if(h==="v"){const d=c.split(Fl);switch(d[0]){case"v":t.vertices.push(parseFloat(d[1]),parseFloat(d[2]),parseFloat(d[3])),d.length>=7?(Ns.setRGB(parseFloat(d[4]),parseFloat(d[5]),parseFloat(d[6]),xt),t.colors.push(Ns.r,Ns.g,Ns.b)):t.colors.push(void 0,void 0,void 0);break;case"vn":t.normals.push(parseFloat(d[1]),parseFloat(d[2]),parseFloat(d[3]));break;case"vt":t.uvs.push(parseFloat(d[1]),parseFloat(d[2]));break}}else if(h==="f"){const u=c.slice(1).trim().split(Fl),m=[];for(let v=0,p=u.length;v<p;v++){const f=u[v];if(f.length>0){const g=f.split("/");m.push(g)}}const _=m[0];for(let v=1,p=m.length-1;v<p;v++){const f=m[v],g=m[v+1];t.addFace(_[0],f[0],g[0],_[1],f[1],g[1],_[2],f[2],g[2])}}else if(h==="l"){const d=c.substring(1).trim().split(" ");let u=[];const m=[];if(c.indexOf("/")===-1)u=d;else for(let _=0,v=d.length;_<v;_++){const p=d[_].split("/");p[0]!==""&&u.push(p[0]),p[1]!==""&&m.push(p[1])}t.addLineGeometry(u,m)}else if(h==="p"){const u=c.slice(1).trim().split(" ");t.addPointGeometry(u)}else if((i=Rg.exec(c))!==null){const d=(" "+i[0].slice(1).trim()).slice(1);t.startObject(d)}else if(Pg.test(c))t.object.startMaterial(c.substring(7).trim(),t.materialLibraries);else if(Cg.test(c))t.materialLibraries.push(c.substring(7).trim());else if(Lg.test(c))console.warn('THREE.OBJLoader: Rendering identifier "usemap" not supported. Textures must be defined in MTL files.');else if(h==="s"){if(i=c.split(" "),i.length>1){const u=i[1].trim().toLowerCase();t.object.smooth=u!=="0"&&u!=="off"}else t.object.smooth=!0;const d=t.object.currentMaterial();d&&(d.smooth=t.object.smooth)}else{if(c==="\0")continue;console.warn('THREE.OBJLoader: Unexpected line: "'+c+'"')}}t.finalize();const r=new gt;if(r.materialLibraries=[].concat(t.materialLibraries),!(t.objects.length===1&&t.objects[0].geometry.vertices.length===0)===!0)for(let o=0,l=t.objects.length;o<l;o++){const c=t.objects[o],h=c.geometry,d=c.materials,u=h.type==="Line",m=h.type==="Points";let _=!1;if(h.vertices.length===0)continue;const v=new bt;v.setAttribute("position",new Je(h.vertices,3)),h.normals.length>0&&v.setAttribute("normal",new Je(h.normals,3)),h.colors.length>0&&(_=!0,v.setAttribute("color",new Je(h.colors,3))),h.hasUVIndices===!0&&v.setAttribute("uv",new Je(h.uvs,2));const p=[];for(let g=0,y=d.length;g<y;g++){const x=d[g],T=x.name+"_"+x.smooth+"_"+_;let w=t.materials[T];if(this.materials!==null){if(w=this.materials.create(x.name),u&&w&&!(w instanceof Gs)){const A=new Gs;tn.prototype.copy.call(A,w),A.color.copy(w.color),w=A}else if(m&&w&&!(w instanceof qi)){const A=new qi({size:10,sizeAttenuation:!1});tn.prototype.copy.call(A,w),A.color.copy(w.color),A.map=w.map,w=A}}w===void 0&&(u?w=new Gs:m?w=new qi({size:1,sizeAttenuation:!1}):w=new Ld,w.name=x.name,w.flatShading=!x.smooth,w.vertexColors=_,t.materials[T]=w),p.push(w)}let f;if(p.length>1){for(let g=0,y=d.length;g<y;g++){const x=d[g];v.addGroup(x.groupStart,x.groupCount,g)}u?f=new tl(v,p):m?f=new Nr(v,p):f=new we(v,p)}else u?f=new tl(v,p[0]):m?f=new Nr(v,p[0]):f=new we(v,p[0]);f.name=c.name,r.add(f)}else if(t.vertices.length>0){const o=new qi({size:1,sizeAttenuation:!1}),l=new bt;l.setAttribute("position",new Je(t.vertices,3)),t.colors.length>0&&t.colors[0]!==void 0&&(l.setAttribute("color",new Je(t.colors,3)),o.vertexColors=!0);const c=new Nr(l,o);r.add(c)}return r}}const Bl=new Map;function Ug(s){const e=Bl.get(s);if(e)return e;const t="./",n=new Ig,i=new Promise(r=>{n.load(`${t}models/${s}`,a=>r(a),void 0,()=>r(null))});return Bl.set(s,i),i}function Fg(s,e){const t=new gt,n=s==="commander"?2.15:s==="elite"?1.98:s==="scout"?1.68:1.8,i=s==="elite"?.56:s==="commander"?.5:.42,r=new rt({color:s==="player"?3359061:3880242,roughness:.72,metalness:.15}),a=new rt({color:e,emissive:e,emissiveIntensity:.25,roughness:.45}),o=new we(new pt(i*1.4,n*.48,i*.85),r);o.position.y=n*.56,o.castShadow=!0,t.add(o);const l=new we(new pt(i*.8,i*.8,i*.8),a);l.position.y=n*.9,l.castShadow=!0,t.add(l);const c=new we(new pt(i*1.25,n*.34,.14),a);c.position.set(0,n*.52,-i*.46),t.add(c);const h=new pt(i*.45,n*.36,i*.45),d=new we(h,r);d.position.set(-i*.32,n*.18,0);const u=new we(h,r);return u.position.set(i*.32,n*.18,0),t.add(d,u),t}function Ng(s,e,t){const n=new gt,i=[],a=e==="player"?3359061:e==="player"?1976635:e==="commander"?3018853:e==="elite"?4396039:e==="guard"?1516884:4144966,o=new Wt({color:329743,side:At});let l=0;return s.traverse(c=>{if(!(c instanceof we))return;l+=1;const h=l%2===0,d=h?t:a,u=new rt({color:d,emissive:h?t:0,emissiveIntensity:h?e==="player"?.16:.22:0,roughness:h?.42:.72,metalness:h?.35:.15}),m=new we(c.geometry,u);m.position.copy(c.position),m.rotation.copy(c.rotation),m.scale.copy(c.scale),m.castShadow=!0,m.receiveShadow=!0,n.add(m),i.push(u);const _=new we(c.geometry,o);_.position.copy(c.position),_.rotation.copy(c.rotation),_.scale.copy(c.scale).multiplyScalar(1.032),n.add(_)}),{bodyGroup:n,baseMaterials:i}}class zl{constructor(e){this.options=e;const t=Il[e.roleKey]??Il.guard;this.accentHex=t.hex,this.accentCss=t.css,this.root.add(this.modelPivot);const n=new Qn(.58,.72,28);n.rotateX(-Math.PI/2);const i=new Wt({color:this.accentHex,transparent:!0,opacity:e.roleKey==="player"?.55:.42,side:Lt,depthWrite:!1});if(this.groundRing=new we(n,i),this.groundRing.position.y=.03,this.root.add(this.groundRing),e.roleKey==="commander"){const m=new Qn(St.commanderAuraRadius-.16,St.commanderAuraRadius,48);m.rotateX(-Math.PI/2);const _=new Wt({color:14239216,transparent:!0,opacity:.24,side:Lt,depthWrite:!1});this.auraRing=new we(m,_),this.auraRing.position.y=.04,this.root.add(this.auraRing)}const r=e.roleKey==="elite"?1.55:e.roleKey==="commander"?1.48:e.roleKey==="scout"?.92:1.15,a=new pt(.11,.11,r),o=new rt({color:e.roleKey==="player"?14870768:9741240,emissive:this.accentHex,emissiveIntensity:.18,metalness:.75,roughness:.25}),l=new we(a,o);l.position.set(0,0,r*.5),l.castShadow=!0,this.weaponPivot.add(l),this.weaponPivot.position.set(.46,1.08,.22),this.modelPivot.add(this.weaponPivot);const c=new Qn(.9,2,20,1,-Math.PI*.42,Math.PI*.84);c.rotateX(-Math.PI/2),c.rotateY(Math.PI/2);const h=new Wt({color:this.accentHex,transparent:!0,opacity:0,side:Lt,depthWrite:!1});this.slashArc=new we(c,h),this.slashArc.position.set(0,1.05,.35),this.root.add(this.slashArc);const d=new pt(.75,.95,.12),u=new rt({color:e.roleKey==="player"?3718648:this.accentHex,emissive:e.roleKey==="player"?959977:this.accentHex,emissiveIntensity:.32,transparent:!0,opacity:.85,roughness:.35,metalness:.5});if(this.shieldMesh=new we(d,u),this.shieldMesh.position.set(0,1.12,.62),this.shieldMesh.visible=!1,this.modelPivot.add(this.shieldMesh),this.attachBody(Fg(e.roleKey,this.accentHex)),Ug(t.modelFile).then(m=>{if(!m||this.disposed)return;const _=Ng(m,e.roleKey,this.accentHex);_.bodyGroup.scale.setScalar(t.scale),this.clearModelPivotBody(),this.modelPivot.add(_.bodyGroup),this.bodyMaterials=_.baseMaterials}),e.showOverheadBar){const m=document.createElement("canvas");m.width=256,m.height=68,this.overheadCanvas=m;const _=new ss(m);_.colorSpace=xt,this.overheadTex=_;const v=new nr({map:_,transparent:!0,depthTest:!1,depthWrite:!1}),p=new no(v);p.position.set(0,t.overheadY,0),p.scale.set(2.15,.56,1),p.renderOrder=15,this.overheadSprite=p,this.root.add(p),this.drawOverheadBar(1,!1,"")}}root=new gt;modelPivot=new gt;weaponPivot=new gt;slashArc;shieldMesh;groundRing;auraRing=null;overheadSprite=null;overheadCanvas=null;overheadTex=null;bodyMaterials=[];disposed=!1;lastHpRatio=-1;lastBuffState=!1;lastStateTag="";accentHex;accentCss;bodyNode=null;clearModelPivotBody(){this.bodyNode&&(this.modelPivot.remove(this.bodyNode),this.bodyNode=null),this.bodyMaterials=[]}attachBody(e){this.clearModelPivotBody(),e.traverse(t=>{t instanceof we&&t.material instanceof rt&&this.bodyMaterials.push(t.material)}),this.bodyNode=e,this.modelPivot.add(e)}drawOverheadBar(e,t,n){if(!this.overheadCanvas||!this.overheadTex)return;const i=this.overheadCanvas.getContext("2d");if(!i)return;i.clearRect(0,0,256,68);const r=n?`${this.options.label} · ${n}`:this.options.label;i.font="700 18px Inter, system-ui, sans-serif",i.textAlign="center",i.lineWidth=4,i.strokeStyle="rgba(2, 6, 23, 0.9)",i.strokeText(r,128,22),i.fillStyle=t?"#f0abfc":"#f1f5f9",i.fillText(r,128,22);const a=36,o=34,l=184,c=16;i.fillStyle="rgba(15, 23, 42, 0.9)",i.fillRect(a,o,l,c);const h=Math.max(0,Math.min(1,e));i.fillStyle=this.accentCss,i.fillRect(a+2,o+2,Math.max(0,(l-4)*h),c-4),i.strokeStyle=t?"#e879f9":"rgba(226, 232, 240, 0.55)",i.lineWidth=2,i.strokeRect(a,o,l,c),this.overheadTex.needsUpdate=!0}updatePose(e){if(this.root.position.set(e.x,e.y,e.z),this.root.rotation.y=e.yawRad,e.isDead){const o=Math.min(1,(e.deathTimer??0)*2.8);this.modelPivot.rotation.x=o*(Math.PI*.48),this.modelPivot.position.y=-o*.35,this.shieldMesh.visible=!1,this.slashArc.material.opacity=0,this.overheadSprite&&(this.overheadSprite.visible=!1),this.auraRing&&(this.auraRing.visible=!1);return}this.overheadSprite&&(this.overheadSprite.visible=!0);const t=e.moveSpeed>.2?Math.abs(Math.sin(e.stridePhase))*.1:Math.sin(e.time*2.6)*.025,n=e.isDodging?.48:e.moveSpeed>.2?.12:0;if(this.modelPivot.position.y=t,this.modelPivot.rotation.x=n,this.modelPivot.rotation.z=e.moveSpeed>.2?Math.sin(e.stridePhase)*.05:0,e.windupActive)this.weaponPivot.rotation.set(-.95,.85,.2),this.weaponPivot.position.set(.55,1.38,.05);else if(e.attackTimer>0){const o=1-Math.min(1,e.attackTimer/.24);this.weaponPivot.rotation.set(.25,-1.55+o*3.1,0),this.weaponPivot.position.set(.46,1.08,.3),this.slashArc.material.opacity=(1-o)*.72,this.slashArc.rotation.y=-.35+o*.9}else this.weaponPivot.rotation.set(.18,0,0),this.weaponPivot.position.set(.46,1.08,.22),this.slashArc.material.opacity=0;this.shieldMesh.visible=e.isBlockingOrGuarding;const i=e.hitFlashTimer>0;for(const o of this.bodyMaterials)if(i)o.emissive.setHex(16777215),o.emissiveIntensity=.85;else{const l=!!e.windupActive;o.emissive.setHex(l?15680580:this.accentHex),o.emissiveIntensity=l?.48:.14}if(this.auraRing){const o=this.auraRing.material;o.opacity=.16+.09*Math.sin(e.time*3.2)}const r=!!e.isBuffed,a=e.stateTag??"";(Math.abs(e.hpRatio-this.lastHpRatio)>.008||r!==this.lastBuffState||a!==this.lastStateTag)&&(this.lastHpRatio=e.hpRatio,this.lastBuffState=r,this.lastStateTag=a,this.drawOverheadBar(e.hpRatio,r,a))}dispose(){this.disposed=!0,this.overheadTex?.dispose()}}class kg{constructor(e){this.callbacks=e,this.element=document.createElement("div"),this.element.className="game-hud",this.element.innerHTML=`
      <div class="hud-top-left">
        <div class="hud-region-card">
          <div class="hud-region-label" data-ref="region">Outpost Courtyard</div>
          <div class="hud-study-badge hidden" data-ref="studyBadge"></div>
          <div class="hud-enemy-count hidden" data-ref="enemyCount"></div>
        </div>
        <div class="hud-fallback hidden" data-ref="fallback">Offline Fallback Active</div>
      </div>

      <div class="hud-top-right" data-ref="topControls">
        <button class="hud-chip-btn" data-action="dev" title="Toggle Adaptation Inspector (F3)">F3 Stats</button>
        <button class="hud-chip-btn" data-action="export">Export JSON</button>
        <button class="hud-chip-btn" data-action="pause">Esc Pause</button>
      </div>

      <div class="hud-banner hidden" data-ref="banner">
        <div class="hud-banner-title" data-ref="bannerTitle"></div>
        <div class="hud-banner-detail" data-ref="bannerDetail"></div>
        <div class="hud-banner-actions" data-ref="bannerActions"></div>
      </div>

      <div class="hud-dev-panel hidden" data-ref="devPanel">
        <div class="hud-dev-header">
          <span>CAPER Adaptation Inspector</span>
          <span class="hud-dev-tag">FREE PLAY ONLY</span>
        </div>
        <div class="hud-dev-body" data-ref="devBody"></div>
      </div>

      <div class="hud-bottom-left">
        <div class="hud-bar-wrap">
          <div class="hud-bar-label"><span>HEALTH</span><span data-ref="hpText">100 / 100</span></div>
          <div class="hud-bar-track"><div class="hud-bar-fill hp" data-ref="hpFill"></div></div>
        </div>
        <div class="hud-bar-wrap">
          <div class="hud-bar-label"><span>STAMINA</span><span data-ref="stamText">100 / 100</span></div>
          <div class="hud-bar-track"><div class="hud-bar-fill stam" data-ref="stamFill"></div></div>
        </div>
      </div>

      <div class="hud-bottom-right">
        <div class="hud-lock-hint" data-ref="lockHint">Click viewport to lock mouse · or drag RMB/MMB to orbit</div>
        <div class="hud-controls-legend">
          <span><kbd>WASD</kbd> Move</span>
          <span><kbd>LMB/J</kbd> Attack</span>
          <span><kbd>RMB/Shift</kbd> Block</span>
          <span><kbd>Space</kbd> Dodge</span>
          <span><kbd>Scroll</kbd> Zoom</span>
        </div>
      </div>

      <div class="hud-pause hidden" data-ref="pauseOverlay">
        <div class="hud-pause-card">
          <h2 data-ref="pauseTitle">Paused</h2>
          <p class="hud-pause-sub">Combat simulation is paused. You can resume at any time or return to the main menu.</p>
          <div class="hud-pause-actions">
            <button class="btn-primary" data-action="resume">Resume</button>
            <button class="btn-secondary hidden" data-action="restart">Restart Free Play</button>
            <button class="btn-danger hidden" data-ref="withdrawBtn" data-action="withdraw">Withdraw from Study</button>
            <button class="btn-ghost" data-action="menu">Return to Menu</button>
          </div>
        </div>
      </div>
    `;const t=n=>this.element.querySelector(n);this.hpFill=t('[data-ref="hpFill"]'),this.hpText=t('[data-ref="hpText"]'),this.stamFill=t('[data-ref="stamFill"]'),this.stamText=t('[data-ref="stamText"]'),this.regionEl=t('[data-ref="region"]'),this.enemyCountEl=t('[data-ref="enemyCount"]'),this.studyBadgeEl=t('[data-ref="studyBadge"]'),this.bannerEl=t('[data-ref="banner"]'),this.bannerTitleEl=t('[data-ref="bannerTitle"]'),this.bannerDetailEl=t('[data-ref="bannerDetail"]'),this.bannerActionsEl=t('[data-ref="bannerActions"]'),this.devPanelEl=t('[data-ref="devPanel"]'),this.devBodyEl=t('[data-ref="devBody"]'),this.lockHintEl=t('[data-ref="lockHint"]'),this.pauseOverlayEl=t('[data-ref="pauseOverlay"]'),this.pauseTitleEl=t('[data-ref="pauseTitle"]'),this.pauseWithdrawBtn=t('[data-ref="withdrawBtn"]'),this.fallbackEl=t('[data-ref="fallback"]'),this.topControlsEl=t('[data-ref="topControls"]'),this.element.addEventListener("click",n=>{const i=n.target.closest("[data-action]");if(!i)return;const r=i.dataset.action;r==="dev"?this.callbacks.onToggleDevStats?.():r==="export"?this.callbacks.onExportSession?.():r==="pause"?this.callbacks.onPauseToggle?.():r==="resume"?this.callbacks.onResume():r==="restart"?this.callbacks.onRestartEncounter?.():r==="withdraw"?this.callbacks.onWithdrawStudy?.():r==="menu"&&this.callbacks.onExitToMenu()})}element;hpFill;hpText;stamFill;stamText;regionEl;enemyCountEl;studyBadgeEl;bannerEl;bannerTitleEl;bannerDetailEl;bannerActionsEl;devPanelEl;devBodyEl;lockHintEl;pauseOverlayEl;pauseTitleEl;pauseWithdrawBtn;fallbackEl;topControlsEl;update(e){const t=Math.max(0,Math.min(100,e.hp/e.maxHp*100)),n=Math.max(0,Math.min(100,e.stamina/e.maxStamina*100));this.hpFill.style.width=`${t}%`,this.hpText.textContent=`${Math.ceil(e.hp)} / ${Math.round(e.maxHp)}`,this.stamFill.style.width=`${n}%`,this.stamText.textContent=`${Math.round(e.stamina)} / ${Math.round(e.maxStamina)}`,this.regionEl.textContent=e.regionLabel,e.activeEnemies>0?(this.enemyCountEl.textContent=`Enemies Remaining: ${e.activeEnemies} / ${e.totalEnemies}`,this.enemyCountEl.classList.remove("hidden")):this.enemyCountEl.classList.add("hidden"),e.mode==="study"&&e.studyBlockLabel?(this.studyBadgeEl.textContent=`${e.studyBlockLabel} · ${e.studyProgressLabel??""}`,this.studyBadgeEl.classList.remove("hidden")):this.studyBadgeEl.classList.add("hidden"),this.fallbackEl.classList.toggle("hidden",!e.fallbackWarning);const i=this.topControlsEl.querySelector('[data-action="dev"]'),r=this.topControlsEl.querySelector('[data-action="export"]');i.classList.toggle("hidden",e.mode==="study"),r.classList.toggle("hidden",e.mode==="study"),e.bannerTitle?(this.bannerEl.classList.remove("hidden","victory","defeat","info"),e.bannerKind&&this.bannerEl.classList.add(e.bannerKind),this.bannerTitleEl.textContent=e.bannerTitle,this.bannerDetailEl.textContent=e.bannerDetail??"",this.bannerActionsEl.innerHTML=""):this.bannerEl.classList.add("hidden"),this.lockHintEl.classList.toggle("hidden",e.pointerLocked),this.pauseOverlayEl.classList.toggle("hidden",!e.paused),this.pauseTitleEl.textContent=e.mode==="study"?"Study Session Paused":"Paused",this.pauseWithdrawBtn.classList.toggle("hidden",e.mode!=="study"),this.pauseOverlayEl.querySelector('[data-action="restart"]').classList.toggle("hidden",e.mode!=="free_play");const o=e.mode==="free_play"&&e.devStatsVisible;if(this.devPanelEl.classList.toggle("hidden",!o),o){const l=e.lastPlan,c=l?.behaviour_estimate;this.devBodyEl.innerHTML=`
        <div class="dev-grid">
          <div><label>Skill Posterior</label><span>${e.skillMean.toFixed(3)} [${e.skillCiLow.toFixed(2)}, ${e.skillCiHigh.toFixed(2)}]</span></div>
          <div><label>Encounters Done</label><span>${e.encountersCompleted}</span></div>
          <div><label>Shift Prob (Skill / Style)</label><span>${e.skillShiftProb.toFixed(2)} / ${e.styleShiftProb.toFixed(2)}</span></div>
          <div><label>Active Algorithm</label><span>${l?l.algorithm_version:"awaiting zone"}</span></div>
          <div><label>Last Composition</label><span>${l?l.composition_signature:"—"}</span></div>
          <div><label>Pred / Target Diff</label><span>${l?`${l.predicted_difficulty.toFixed(3)} / ${l.target_difficulty.toFixed(3)}`:"—"}</span></div>
          <div><label>Horizon / VoI</label><span>${l?`H=${l.lookahead_horizon_used} (VoI ${l.lookahead_voi.toFixed(4)})`:"—"}</span></div>
          <div><label>Tail Risk / Safe Pool</label><span>${l?`${l.tail_risk.toFixed(3)} (${l.safe_pool_size} safe, ${l.rejected_unsafe_count} cut)`:"—"}</span></div>
          <div><label>Diversity / Fallback</label><span>${l?`${l.novelty_score.toFixed(2)} / ${l.safety_fallback_triggered?"YES":"no"}`:"—"}</span></div>
          <div><label>Decision Latency</label><span>${l?`${l.generation_latency_ms.toFixed(2)} ms`:"—"}</span></div>
        </div>
        ${c?`
          <div class="dev-bars">
            ${this.barRow("Agg",c.aggressive,"#f97316")}
            ${this.barRow("Def",c.defensive,"#3b82f6")}
            ${this.barRow("Eva",c.evasive,"#10b981")}
            ${this.barRow("Res",c.resource_conscious,"#eab308")}
          </div>`:""}
      `}}barRow(e,t,n){const i=Math.max(0,Math.min(100,t*100));return`<div class="dev-bar"><span>${e}</span><div class="dev-bar-track"><div style="width:${i}%;background:${n}"></div></div><em>${t.toFixed(2)}</em></div>`}}class Og{constructor(e,t,n,i,r,a,o={}){this.callbacks=o,this.id=e,this.archetype=t,this.factionId=n,this.x=i,this.z=r,this.homeX=i,this.homeZ=r,this.maxHealth=t.max_health,this.health=t.max_health,this.flankPhase=a*1.87,this.strafeSign=a%2===0?1:-1,this.patrolAngle=a*1.25}id;archetype;factionId;radius=St.enemyRadius;x;z;homeX;homeZ;yawRad=0;health;maxHealth;state="chase";isAlive=!0;isGuarding=!1;isBuffedByCommander=!1;attackTimer=0;windupTimer=0;staggerTimer=0;evadeCooldown=0;guardTimer=0;hitFlashTimer=0;attackSwingTimer=0;deathTimer=0;stridePhase=0;moveSpeedCurrent=0;flankPhase;strafeSign;elapsedTime=0;sidestepTimer=0;sidestepDir=1;patrolAngle=0;windupDuration(){return this.archetype.archetype_id==="elite"?.56:this.archetype.archetype_id==="commander"?.44:this.archetype.archetype_id==="guard"?.36:.22}effectiveAttackCooldown(){const e=this.archetype.attack_cooldown;return this.archetype.archetype_id==="scout"?e*.85:this.archetype.archetype_id==="elite"?e*1.2:e}getEffectiveDamage(){const e=this.isBuffedByCommander&&this.archetype.archetype_id!=="commander"?1+St.commanderDamageBuff:1;return this.archetype.attack_damage*e}update(e,t,n,i,r,a,o,l){if(this.elapsedTime+=e,this.hitFlashTimer>0&&(this.hitFlashTimer=Math.max(0,this.hitFlashTimer-e)),this.attackSwingTimer>0&&(this.attackSwingTimer=Math.max(0,this.attackSwingTimer-e)),this.attackTimer>0&&(this.attackTimer=Math.max(0,this.attackTimer-e)),this.evadeCooldown>0&&(this.evadeCooldown=Math.max(0,this.evadeCooldown-e)),!this.isAlive){this.deathTimer+=e,this.moveSpeedCurrent=0,this.state="defeated";return}if(this.isBuffedByCommander=!1,this.archetype.archetype_id!=="commander"){for(const g of r)if(g.isAlive&&g.archetype.archetype_id==="commander"&&Math.hypot(this.x-g.x,this.z-g.z)<=St.commanderAuraRadius){this.isBuffedByCommander=!0;break}}if(this.staggerTimer>0){this.staggerTimer-=e,this.state="stagger",this.moveSpeedCurrent=0,this.isGuarding=!1;return}const c=t-this.x,h=n-this.z,d=Math.hypot(c,h),u=Zn(c,h);if(i){this.state="idle",this.isGuarding=!1,this.moveSpeedCurrent=0;return}if(this.state==="windup"){if(this.windupTimer-=e,this.yawRad+=qs(Math.atan2(u.x,u.z),this.yawRad)*Math.min(1,e*10),this.moveSpeedCurrent=0,this.windupTimer<=0){this.state="attack",this.attackSwingTimer=.28,this.attackTimer=this.effectiveAttackCooldown();const g=this.archetype.archetype_id==="elite"?.55:.35;d<=this.archetype.attack_range+g&&this.callbacks.onHitPlayer?.(this.getEffectiveDamage(),this),this.state="chase"}return}if(this.sidestepTimer>0){this.sidestepTimer-=e;const g=-u.z*this.sidestepDir,y=u.x*this.sidestepDir,x=this.archetype.movement_speed*1.35;this.x+=g*x*e,this.z+=y*x*e,this.moveSpeedCurrent=x,this.stridePhase+=e*x*2,this.yawRad=Math.atan2(u.x,u.z),Zi(this,a,o,l);return}if(d>this.archetype.detection_radius*1.35){this.state="patrol",this.isGuarding=!1,this.patrolAngle+=e*.45;const g=this.homeX+Math.cos(this.patrolAngle)*3.5,y=this.homeZ+Math.sin(this.patrolAngle)*3.5,x=Zn(g-this.x,y-this.z),T=this.archetype.movement_speed*.42;this.x+=x.x*T*e,this.z+=x.z*T*e,this.yawRad+=qs(Math.atan2(x.x,x.z),this.yawRad)*Math.min(1,e*8),this.moveSpeedCurrent=T,this.stridePhase+=e*T*1.6,Zi(this,a,o,l);return}if(d<=this.archetype.attack_range&&this.attackTimer<=0){this.isGuarding=!1,this.state="windup",this.windupTimer=this.windupDuration(),this.moveSpeedCurrent=0,this.archetype.archetype_id==="elite"&&this.callbacks.onFeedback?.("HEAVY!","#fb923c",this,.9);return}const m=this.archetype.behaviour_config;let _=u.x,v=u.z,p=this.archetype.movement_speed;if(this.isGuarding=!1,this.archetype.archetype_id==="scout"){const g=-u.z,y=u.x,x=Math.sin(this.elapsedTime*1.3+this.flankPhase)*1.5*m.flank_tendency;d<4.8&&this.attackTimer>.25?(_=g*this.strafeSign*.95-u.x*.35,v=y*this.strafeSign*.95-u.z*.35,this.state="flank"):(_=u.x+g*x*.55,v=u.z+y*x*.55,this.state="flank")}else if(this.archetype.archetype_id==="guard")d<7.5&&(this.attackTimer>0||d>this.archetype.attack_range*1.05)&&m.guard_tendency>=.6?(this.isGuarding=!0,this.guardTimer+=e,p*=.68,this.state="guard"):this.state="chase";else if(this.archetype.archetype_id==="elite")this.attackTimer>.45&&d<5.5?(this.isGuarding=!0,p*=.55,this.state="guard"):this.state="chase";else if(this.archetype.archetype_id==="commander")if(r.filter(y=>y.isAlive&&y.id!==this.id).length>0&&d<4.6&&this.attackTimer>.2){const y=-u.z,x=u.x;_=-u.x*.55+y*this.strafeSign*.65,v=-u.z*.55+x*this.strafeSign*.65,this.state="flank",p*=.85}else this.state="chase";for(const g of r){if(!g.isAlive||g.id===this.id)continue;const y=this.x-g.x,x=this.z-g.z,T=Math.hypot(y,x);if(T>.01&&T<2.2){const w=(2.2-T)*.6;_+=y/T*w,v+=x/T*w}}const f=Zn(_,v);d>this.archetype.attack_range*.88||this.state==="flank"?(this.x+=f.x*p*e,this.z+=f.z*p*e,this.moveSpeedCurrent=p,this.stridePhase+=e*p*1.7):this.moveSpeedCurrent=0,u.len>.01&&(this.yawRad+=qs(Math.atan2(u.x,u.z),this.yawRad)*Math.min(1,e*11)),Zi(this,a,o,l)}tryEvadeIncomingSwing(e){return!this.isAlive||this.evadeCooldown>0||this.state==="windup"||this.archetype.behaviour_config.dodge_tendency<.5?!1:e<this.archetype.behaviour_config.dodge_tendency*.45?(this.sidestepTimer=.24,this.sidestepDir=e<.2?-1:1,this.evadeCooldown=2.6,this.callbacks.onFeedback?.("EVADE!","#facc15",this,.88),!0):!1}receiveDamage(e,t,n){if(!this.isAlive||e<=0)return{taken:0,killed:!1};let i=e,r=`-${Math.round(i)}`,a="#fef08a";if(this.isGuarding){const c=Zn(t-this.x,n-this.z);if(Math.sin(this.yawRad)*c.x+Math.cos(this.yawRad)*c.z>.1){const d=this.archetype.archetype_id==="guard"?.5:.35;i=e*(1-d),r=`GUARD -${Math.round(i)}`,a="#93c5fd"}}this.health=Math.max(0,this.health-i),this.hitFlashTimer=.14,this.archetype.archetype_id!=="elite"&&!this.isGuarding&&(this.staggerTimer=.12);const o=Zn(this.x-t,this.z-n),l=this.archetype.archetype_id==="elite"?.22:.45;return this.x+=o.x*l,this.z+=o.z*l,this.callbacks.onFeedback?.(r,a,this,.95),this.health<=0?(this.isAlive=!1,this.state="defeated",this.deathTimer=0,this.callbacks.onFeedback?.("DEFEATED","#cbd5e1",this,1),{taken:i,killed:!0}):{taken:i,killed:!1}}}class Bg{constructor(e){this.scene=e}entries=[];spawn(e,t,n,i,r="#f8fafc",a=1){const o=document.createElement("canvas");o.width=256,o.height=64;const l=o.getContext("2d");if(!l)return;l.clearRect(0,0,o.width,o.height),l.font="800 32px Inter, system-ui, sans-serif",l.textAlign="center",l.textBaseline="middle",l.lineWidth=6,l.strokeStyle="rgba(2, 6, 23, 0.92)",l.strokeText(e,128,34),l.fillStyle=r,l.fillText(e,128,34);const c=new ss(o);c.colorSpace=xt;const h=new nr({map:c,transparent:!0,depthTest:!1,depthWrite:!1}),d=new no(h);d.position.set(t+(Math.random()-.5)*.35,n,i+(Math.random()-.5)*.35),d.scale.set(2.4*a,.6*a,1),d.renderOrder=20,this.scene.add(d),this.entries.push({sprite:d,material:h,texture:c,age:0,lifetime:.95,vy:1.55})}update(e){for(let t=this.entries.length-1;t>=0;t--){const n=this.entries[t];if(n.age+=e,n.age>=n.lifetime){this.scene.remove(n.sprite),n.texture.dispose(),n.material.dispose(),this.entries.splice(t,1);continue}n.sprite.position.y+=n.vy*e,n.vy*=.94;const i=n.age/n.lifetime;n.material.opacity=i<.65?1:Math.max(0,1-(i-.65)/.35)}}clear(){for(const e of this.entries)this.scene.remove(e.sprite),e.texture.dispose(),e.material.dispose();this.entries.length=0}}class zg{constructor(e={}){this.callbacks=e,this.telemetry=this.makeBlankTelemetry("",0,.5)}x=it.spawnPosition.x;y=0;z=it.spawnPosition.z;yawRad=0;radius=it.radius;health=it.maxHealth;maxHealth=it.maxHealth;stamina=it.maxStamina;maxStamina=it.maxStamina;isBlocking=!1;isDodging=!1;isDead=!1;attackTimer=0;attackCooldownRemaining=0;dodgeTimer=0;hitFlashTimer=0;moveSpeedCurrent=0;stridePhase=0;dodgeDirX=0;dodgeDirZ=1;encounterActive=!1;telemetry;makeBlankTelemetry(e,t,n){return{encounterId:e,combatDurationSec:0,damageDealt:0,damageReceived:0,damageMitigated:0,offensiveActions:0,defensiveActions:0,evasiveActions:0,resourcesConsumed:0,resourcesAvailable:this.maxStamina,enemiesDefeated:0,totalEnemies:t,difficultyHint:n}}startEncounterTelemetry(e,t,n){this.encounterActive=!0,this.telemetry=this.makeBlankTelemetry(e,t,n)}stopEncounterTelemetry(){this.encounterActive=!1}getActiveTelemetry(){return this.telemetry}recordEnemyDefeated(){this.encounterActive&&(this.telemetry.enemiesDefeated+=1)}recordDamageDealt(e){this.encounterActive&&e>0&&(this.telemetry.damageDealt+=e)}finalizeTelemetry(e,t,n,i){return this.encounterActive=!1,{encounter_id:this.telemetry.encounterId,completed:e,abandoned:t,player_survived:!this.isDead&&this.health>0,combat_duration_sec:Math.max(.5,this.telemetry.combatDurationSec),damage_dealt:this.telemetry.damageDealt,damage_received:this.telemetry.damageReceived,damage_mitigated:this.telemetry.damageMitigated,offensive_actions:this.telemetry.offensiveActions,defensive_actions:this.telemetry.defensiveActions,evasive_actions:this.telemetry.evasiveActions,resources_consumed:this.telemetry.resourcesConsumed,resources_available:Math.max(this.maxStamina,this.telemetry.resourcesAvailable),player_max_health:this.maxHealth,enemies_defeated:this.telemetry.enemiesDefeated,total_enemies:Math.max(1,this.telemetry.totalEnemies),encounter_difficulty_hint:this.telemetry.difficultyHint,study_session_id:n??null,condition_label:i??null}}restoreResources(e=!0){this.health=this.maxHealth,this.stamina=this.maxStamina,this.isDead=!1,this.isBlocking=!1,this.isDodging=!1,this.dodgeTimer=0,this.attackTimer=0,this.attackCooldownRemaining=0,this.hitFlashTimer=0,e&&this.callbacks.onFeedback?.("+100 HP RESTORED","#4ade80",1.05)}resetPosition(e=0,t=0,n=0){this.x=e,this.y=0,this.z=t,this.yawRad=n}update(e,t,n,i,r){if(this.hitFlashTimer>0&&(this.hitFlashTimer=Math.max(0,this.hitFlashTimer-e)),this.attackTimer>0&&(this.attackTimer=Math.max(0,this.attackTimer-e)),this.attackCooldownRemaining>0&&(this.attackCooldownRemaining=Math.max(0,this.attackCooldownRemaining-e)),this.encounterActive&&!this.isDead&&(this.telemetry.combatDurationSec+=e),this.isDead){this.moveSpeedCurrent=0,this.isBlocking=!1,this.isDodging=!1;return}const a=t.cameraForwardX*t.moveZ+t.cameraRightX*t.moveX,o=t.cameraForwardZ*t.moveZ+t.cameraRightZ*t.moveX,l=Zn(a,o);if(t.dodgePressed&&!this.isDodging&&this.stamina>=it.dodgeStaminaCost&&(this.isDodging=!0,this.isBlocking=!1,this.dodgeTimer=it.dodgeDuration,l.len>.1?(this.dodgeDirX=l.x,this.dodgeDirZ=l.z):(this.dodgeDirX=Math.sin(this.yawRad),this.dodgeDirZ=Math.cos(this.yawRad)),this.yawRad=Math.atan2(this.dodgeDirX,this.dodgeDirZ),this.consumeStamina(it.dodgeStaminaCost),this.encounterActive&&(this.telemetry.evasiveActions+=1)),this.isDodging){this.dodgeTimer-=e,this.x+=this.dodgeDirX*it.dodgeSpeed*e,this.z+=this.dodgeDirZ*it.dodgeSpeed*e,this.moveSpeedCurrent=it.dodgeSpeed,this.dodgeTimer<=0&&(this.isDodging=!1,this.dodgeTimer=0),Zi(this,n,i,r);return}if(t.blockHeld&&this.stamina>=1?(!this.isBlocking&&t.blockJustPressed&&this.stamina>=it.blockStaminaCost?(this.consumeStamina(it.blockStaminaCost),this.encounterActive&&(this.telemetry.defensiveActions+=1)):!this.isBlocking&&this.encounterActive&&(this.telemetry.defensiveActions+=1),this.isBlocking=!0):this.isBlocking=!1,!this.isBlocking&&this.stamina<this.maxStamina){const h=this.stamina;this.stamina=Math.min(this.maxStamina,this.stamina+it.staminaRegenRate*e);const d=this.stamina-h;this.encounterActive&&d>0&&(this.telemetry.resourcesAvailable+=d)}const c=it.moveSpeed*(this.isBlocking?it.blockingMoveMultiplier:1);if(l.len>.05){if(this.x+=l.x*c*e,this.z+=l.z*c*e,this.moveSpeedCurrent=c,this.stridePhase+=e*c*1.9,!t.attackPressed){const h=Math.atan2(l.x,l.z);this.yawRad+=qs(h,this.yawRad)*Math.min(1,e*14)}}else this.moveSpeedCurrent=0;if(t.attackPressed&&this.attackCooldownRemaining<=0&&this.stamina>=it.attackStaminaCost){const h=Zn(t.cameraForwardX,t.cameraForwardZ),d=h.len>.01?h.x:Math.sin(this.yawRad),u=h.len>.01?h.z:Math.cos(this.yawRad);this.yawRad=Math.atan2(d,u),this.consumeStamina(it.attackStaminaCost),this.attackCooldownRemaining=it.attackCooldown,this.attackTimer=.24,this.encounterActive&&(this.telemetry.offensiveActions+=1),this.callbacks.onAttackSwing?.({centerX:this.x+d*it.attackCenterForwardOffset,centerZ:this.z+u*it.attackCenterForwardOffset,radius:it.attackRange,damage:it.attackDamage,forwardX:d,forwardZ:u})}Zi(this,n,i,r)}receiveDamage(e){if(this.isDead||e<=0)return{taken:0,mitigated:0,dodged:!1};if(this.isDodging)return this.encounterActive&&(this.telemetry.damageMitigated+=e),this.callbacks.onFeedback?.("DODGED!","#38bdf8",1),this.callbacks.onDamaged?.(0,e,!0),{taken:0,mitigated:e,dodged:!0};let t=e,n=0;return this.isBlocking?(n=e*it.blockMitigationRatio,t=e-n,this.callbacks.onFeedback?.(`BLOCK -${Math.round(t)}`,"#93c5fd",.95)):this.callbacks.onFeedback?.(`-${Math.round(t)}`,"#f87171",1),this.health=Math.max(0,this.health-t),this.hitFlashTimer=.16,this.encounterActive&&(this.telemetry.damageReceived+=t,this.telemetry.damageMitigated+=n),this.callbacks.onDamaged?.(t,n,!1),this.health<=0&&(this.isDead=!0),{taken:t,mitigated:n,dodged:!1}}consumeStamina(e){this.stamina=Math.max(0,this.stamina-e),this.encounterActive&&(this.telemetry.resourcesConsumed+=e)}}function Uc(s){let e=s>>>0;return()=>(e=1664525*e+1013904223>>>0,e/4294967296)}function Fc(s,e=24){const t=document.createElement("canvas");t.width=256,t.height=256;const n=t.getContext("2d");n.fillStyle=s.base,n.fillRect(0,0,256,256);const i=Uc(1337);for(let a=0;a<650;a++){n.fillStyle=a%3===0?s.alt:a%3===1?s.accent:s.grain,n.globalAlpha=.14+i()*.22;const o=2+i()*14;n.beginPath(),n.arc(i()*256,i()*256,o,0,Math.PI*2),n.fill()}n.globalAlpha=1;const r=new ss(t);return r.wrapS=Ji,r.wrapT=Ji,r.repeat.set(e,e),r.colorSpace=xt,r}function Nc(){const s=document.createElement("canvas");s.width=16,s.height=256;const e=s.getContext("2d"),t=e.createLinearGradient(0,0,0,256);t.addColorStop(0,"#10213d"),t.addColorStop(.38,"#284a70"),t.addColorStop(.62,"#6485a3"),t.addColorStop(.76,"#b7c7d3"),t.addColorStop(1,"#4a5562"),e.fillStyle=t,e.fillRect(0,0,16,256);const n=new ss(s);return n.colorSpace=xt,new we(new ao(240,24,16),new Wt({map:n,side:At,fog:!1}))}function kc(s){const e=new Od(12113136,3884082,.92);s.add(e);const t=new ol(16773590,1.45);t.position.set(55,78,-32),t.castShadow=!0,t.shadow.mapSize.set(2048,2048),t.shadow.camera.near=10,t.shadow.camera.far=210;const n=88;t.shadow.camera.left=-n,t.shadow.camera.right=n,t.shadow.camera.top=n,t.shadow.camera.bottom=-n,t.shadow.bias=-5e-4,s.add(t);const i=new ol(8169176,.42);i.position.set(-45,36,60),s.add(i)}function Na(s,e){const t=new gt,n=new we(new _n(.24,.36,s*.36,7),new rt({color:5519397,roughness:.92}));n.position.y=s*.18,n.castShadow=!0,n.receiveShadow=!0,t.add(n);const i=new rt({color:e,roughness:.88,flatShading:!0});for(let r=0;r<3;r++){const a=(2.1-r*.5)*(s/7.5),o=s*(.34-r*.05),l=new we(new Ui(a,o,7),i);l.position.y=s*(.36+r*.22),l.castShadow=!0,l.receiveShadow=!0,t.add(l)}return t}function Hg(s,e,t){const n=new ro(s,0),i=new we(n,new rt({color:t,roughness:.9,flatShading:!0}));return i.scale.set(1+Math.sin(s*3)*.18,e,1),i.position.y=s*e*.42,i.rotation.set(s*.5,s*1.1,0),i.castShadow=!0,i.receiveShadow=!0,i}function ka(s){const e=new gt,t=new rt({color:9078678,roughness:.85,flatShading:!0}),n=new we(new pt(1.5,.45,1.5),t);n.position.y=.225,n.castShadow=!0,n.receiveShadow=!0,e.add(n);const i=new we(new _n(.48,.54,s,8),t);if(i.position.y=.45+s*.5,i.castShadow=!0,i.receiveShadow=!0,e.add(i),s>4.2){const r=new we(new pt(1.38,.35,1.38),t);r.position.y=.45+s+.175,r.castShadow=!0,e.add(r)}return e}function Vg(){const s=new gt,e=new rt({color:14075826,roughness:.9}),t=new rt({color:6044193,roughness:.88}),n=new rt({color:8138002,roughness:.82,flatShading:!0}),i=new we(new pt(4.8,3.1,4),e);i.position.y=1.55,i.castShadow=!0,i.receiveShadow=!0,s.add(i);const r=new we(new Ui(4.1,2.2,4),n);r.position.y=4.15,r.rotation.y=Math.PI/4,r.castShadow=!0,s.add(r);const a=new we(new pt(.95,1.7,.16),t);a.position.set(0,.85,2.02),s.add(a);const o=new Wt({color:16639626}),l=new we(new pt(.8,.72,.12),o);return l.position.set(1.4,1.75,2.02),s.add(l),s}function Gg(){const s=new gt,e=new rt({color:4533016,roughness:.9}),t=new we(new _n(.08,.12,3.3,6),e);t.position.y=1.65,t.castShadow=!0,s.add(t);const n=new we(new pt(.75,.1,.1),e);n.position.set(.32,3.15,0),s.add(n);const i=new we(new pt(.28,.36,.28),new Wt({color:16569165}));return i.position.set(.62,2.86,0),s.add(i),s}function ks(s,e,t,n){const i=new we(new ir(t,36),new rt({color:n,roughness:.98,polygonOffset:!0,polygonOffsetFactor:-1}));return i.rotation.x=-Math.PI/2,i.position.set(s,.012,e),i.receiveShadow=!0,i}function Hl(s,e,t,n,i=3.2){const r=Math.hypot(t-s,n-e),a=new we(new ni(i,r),new rt({color:9139029,roughness:.96,polygonOffset:!0,polygonOffsetFactor:-2}));return a.rotation.x=-Math.PI/2,a.rotation.z=Math.atan2(t-s,n-e),a.position.set((s+t)/2,.018,(e+n)/2),a.receiveShadow=!0,a}function Wg(s,e){const t=document.createElement("canvas");t.width=512,t.height=96;const n=t.getContext("2d");n.font="800 32px Inter, system-ui, sans-serif",n.textAlign="center",n.textBaseline="middle",n.lineWidth=7,n.strokeStyle="rgba(2, 6, 23, 0.88)",n.strokeText(s,256,48),n.fillStyle=e,n.fillText(s,256,48);const i=new ss(t);i.colorSpace=xt;const r=new no(new nr({map:i,transparent:!0,depthTest:!1}));return r.scale.set(9.5,1.8,1),r}function Xg(){const s=new gt,e=[],t=[],n=[];s.add(Nc()),kc(s);const i=Fc({base:"#455c37",alt:"#374c2c",accent:"#536b42",grain:"#2e3e24"},28);n.push(i);const r=new we(new ni(240,240),new rt({map:i,roughness:.96}));r.rotation.x=-Math.PI/2,r.receiveShadow=!0,s.add(r),s.add(ks(20,20,28,3362092)),s.add(ks(60,40,29,6448750)),s.add(ks(-40,45,27,6775923)),s.add(ks(5,-35,26,6975043));for(const g of Xs)s.add(Hl(0,0,g.center.x,g.center.z,3));s.add(Hl(20,20,60,40,2.6));const a=new we(new _n(6.5,7,.08,24),new rt({color:7566195,roughness:.92}));a.position.set(0,.03,0),a.receiveShadow=!0,s.add(a);for(const g of Xs){const y=new we(new Qn(g.triggerRadius-.35,g.triggerRadius,48),new Wt({color:g.accentHex,transparent:!0,opacity:.62,side:Lt,depthWrite:!1}));y.rotation.x=-Math.PI/2,y.position.set(g.center.x,.05,g.center.z),s.add(y);const x=new we(new _n(.18,.38,12,12,1,!0),new Wt({color:g.accentHex,transparent:!0,opacity:.14,side:Lt,depthWrite:!1}));x.position.set(g.center.x,6,g.center.z),s.add(x);const T=Wg(g.label.toUpperCase(),`#${g.accentHex.toString(16).padStart(6,"0")}`);T.position.set(g.center.x,6.2,g.center.z),s.add(T),t.push({zoneId:g.zoneId,regionId:g.regionId,ring:y,beacon:x,baseColor:g.accentHex,baseOpacity:.62})}const o=(g,y,x)=>{if(Math.hypot(g,y)<9.5)return!0;for(const T of Xs)if(Math.hypot(g-T.center.x,y-T.center.z)<T.triggerRadius+x)return!0;return!1},l=Uc(4242);for(let g=0;g<42;g++){const y=-6+l()*54,x=-6+l()*58;if(o(y,x,5.5))continue;const T=6.2+l()*4.2,w=g%3===0?1984032:g%3===1?2776108:2247475,A=Na(T,w);A.position.set(y,0,x),s.add(A),e.push({x:y,z:x,radius:.68,height:T,kind:"tree"})}for(let g=0;g<34;g++){const y=36+l()*54,x=14+l()*56;if(o(y,x,6.5))continue;const T=1.2+l()*2.1,w=.8+l()*1.1,A=Hg(T,w,g%2===0?6583435:4674921);A.position.x=y,A.position.z=x,s.add(A),e.push({x:y,z:x,radius:T*.9,height:T*w*1.2,kind:"rock"})}for(let g=0;g<12;g++){const y=g/12*Math.PI*2,x=new we(new Ui(18+l()*14,24+l()*22,6),new rt({color:3884116,roughness:.95,flatShading:!0}));x.position.set(Math.cos(y)*116,10,Math.sin(y)*116),s.add(x)}const c=[0,.72,1.45,2.35,3.1,3.85,4.72,5.55];for(let g=0;g<c.length;g++){const y=c[g],x=-40+Math.cos(y)*14.5,T=45+Math.sin(y)*14.5,w=g%2===0?5.1:3.2+g%3*.7,A=ka(w);A.position.set(x,0,T),s.add(A),e.push({x,z:T,radius:.88,height:w+.5,kind:"pillar"})}const h=new we(new pt(8.5,.85,1.4),new rt({color:8025736,roughness:.88,flatShading:!0}));h.position.set(-40,6,59.2),h.castShadow=!0,s.add(h);const d=[[-10,-48,.4],[22,-49,-.55],[24,-28,-1.6]];for(const[g,y,x]of d){const T=Vg();T.position.set(g,0,y),T.rotation.y=x,s.add(T),e.push({x:g,z:y,radius:3.1,height:4.5,kind:"cottage"})}const u=[[6,5],[14,15],[3,-10],[4,-24],[-13,14],[-28,32],[38,29]];for(const[g,y]of u){const x=Gg();x.position.set(g,0,y),s.add(x),e.push({x:g,z:y,radius:.28,height:3.3,kind:"lantern"})}const m=new gt;m.position.set(-18,0,-24);const _=new we(new _n(1.7,2.7,9,8),new rt({color:12759711,roughness:.9,flatShading:!0}));_.position.y=4.5,_.castShadow=!0,m.add(_);const v=new we(new Ui(2.3,2.3,8),new rt({color:6044193,roughness:.85}));v.position.y=10.1,m.add(v);const p=new gt;p.position.set(0,7.6,2.15);const f=new rt({color:15590354,roughness:.8});for(let g=0;g<4;g++){const y=new we(new pt(.42,4.4,.08),f);y.position.y=2.2;const x=new gt;x.rotation.z=g*Math.PI/2,x.add(y),p.add(x)}m.add(p),s.add(m),e.push({x:-18,z:-24,radius:2.9,height:10,kind:"cottage"});for(let g=0;g<36;g++){const y=g/36*Math.PI*2,x=88+g%3*4,T=Na(8.5+g%4,1849890);T.position.set(Math.cos(y)*x,0,Math.sin(y)*x),s.add(T)}return{root:s,obstacles:e,zoneVisuals:t,windmillBlade:p,dispose:()=>{for(const g of n)g.dispose()}}}function qg(){const s=new gt,e=[],t=[];s.add(Nc()),kc(s);const n=Fc({base:"#525963",alt:"#454c54",accent:"#646c78",grain:"#3a4047"},14);t.push(n);const i=new we(new ir(St.studyArenaRadius+2.5,48),new rt({map:n,roughness:.9}));i.rotation.x=-Math.PI/2,i.receiveShadow=!0,s.add(i);const r=new we(new ni(240,240),new rt({color:3492142,roughness:.98}));r.rotation.x=-Math.PI/2,r.position.y=-.05,s.add(r);const a=new we(new Qn(St.studyArenaRadius-.5,St.studyArenaRadius,64),new Wt({color:9741240,transparent:!0,opacity:.55,side:Lt}));a.rotation.x=-Math.PI/2,a.position.y=.03,s.add(a);for(let o=0;o<8;o++){const l=o/8*Math.PI*2,c=Math.cos(l)*(St.studyArenaRadius+.6),h=Math.sin(l)*(St.studyArenaRadius+.6),d=ka(o%2===0?5.2:3.9);d.position.set(c,0,h),s.add(d),e.push({x:c,z:h,radius:1,height:5.5,kind:"pillar"})}for(let o=0;o<4;o++){const l=Math.PI/4+o*Math.PI/2,c=Math.cos(l)*11.5,h=Math.sin(l)*11.5,d=ka(2.9);d.position.set(c,0,h),s.add(d),e.push({x:c,z:h,radius:.9,height:3.3,kind:"pillar"})}for(let o=0;o<24;o++){const l=o/24*Math.PI*2,c=Na(8.5,2180134);c.position.set(Math.cos(l)*44,0,Math.sin(l)*44),s.add(c)}return{root:s,obstacles:e,zoneVisuals:[],windmillBlade:null,dispose:()=>{for(const o of t)o.dispose()}}}class Vl{constructor(e){this.opts=e,this.opts.controller.resetPlayer(e.playerId),this.scene=new Td,this.scene.background=new ke(2044749),this.scene.fog=new to(4677237,e.mode==="study"?.011:.0085);const t=Math.max(1,e.container.clientWidth),n=Math.max(1,e.container.clientHeight);this.camera=new Vt(62,t/n,.2,320),this.renderer=new wg({antialias:!0,powerPreference:"high-performance"}),this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2)),this.renderer.setSize(t,n),this.renderer.shadowMap.enabled=!0,this.renderer.shadowMap.type=tc,this.renderer.toneMapping=nc,this.renderer.toneMappingExposure=1.12,this.opts.container.appendChild(this.renderer.domElement),this.world=e.mode==="study"?qg():Xg(),this.scene.add(this.world.root),this.arenaBounds=e.mode==="study"?{x:0,z:0,radius:St.studyArenaRadius}:void 0,this.floatingText=new Bg(this.scene),this.player=new zg({onFeedback:(i,r,a)=>this.floatingText.spawn(i,this.player.x,2.35,this.player.z,r,a??1),onDamaged:i=>{i>0&&(this.shakeIntensity=Math.min(.32,.08+i*.008),this.shakeTimer=.16)},onAttackSwing:i=>this.resolvePlayerAttack(i.centerX,i.centerZ,i.radius,i.damage)}),this.playerRig=new zl({roleKey:"player",label:"Adventurer",showOverheadBar:!1}),this.scene.add(this.playerRig.root),this.camCtrl=new Ag(this.camera,this.renderer.domElement),this.camCtrl.active=!0,this.camCtrl.attach(),e.mode==="free_play"?(this.player.resetPosition(0,0,Math.PI*.25),this.camCtrl.reset(Math.PI*.25)):(this.player.resetPosition(0,-10,0),this.camCtrl.reset(0)),this.hud=new kg({onResume:()=>{this.paused=!1,this.camCtrl.requestPointerLock()},onExitToMenu:()=>this.opts.onExitToMenu(),onRestartEncounter:()=>this.restartFreePlay(),onToggleDevStats:()=>{this.opts.mode==="free_play"&&(this.devStatsVisible=!this.devStatsVisible)},onExportSession:()=>this.opts.onExportFreePlay?.(),onPauseToggle:()=>this.togglePause(),onWithdrawStudy:()=>this.opts.onWithdrawStudy?.()}),this.opts.container.appendChild(this.hud.element),window.addEventListener("resize",this.onResizeBound),window.addEventListener("keydown",this.onKeyDownBound),window.addEventListener("keyup",this.onKeyUpBound),this.renderer.domElement.addEventListener("mousedown",this.onMouseDownBound),window.addEventListener("mouseup",this.onMouseUpBound),this.renderer.domElement.addEventListener("contextmenu",this.onContextMenuBound),e.mode==="free_play"&&this.showBanner("Explore the Realm","Enter any glowing zone ring to trigger an adaptive encounter. Press F3 to inspect CAPER.","info",4.5),this.lastFrameMs=performance.now(),this.loop(this.lastFrameMs)}renderer;scene;camera;camCtrl;world;floatingText;hud;player;playerRig;keys=new Set;enemies=[];rafId=null;lastFrameMs=0;elapsedSec=0;disposed=!1;paused=!1;devStatsVisible=!1;mouseAttackQueued=!1;mouseBlockHeld=!1;blockJustPressed=!1;attackKeyJustPressed=!1;dodgeKeyJustPressed=!1;shakeTimer=0;shakeIntensity=0;activeZone=null;activePlan=null;lastPlan=null;zoneCooldown=new Map;history=[];encounterIndexInBlock=0;skillMean=.5;skillStd=.26;skillCiLow=.05;skillCiHigh=.95;skillShiftProb=0;styleShiftProb=0;encountersCompleted=0;currentRegionLabel="Outpost Courtyard";bannerTitle=null;bannerDetail=null;bannerKind=null;bannerTimer=0;studyCombatFrozen=!1;arenaBounds;onResizeBound=()=>this.handleResize();onKeyDownBound=e=>this.handleKeyDown(e);onKeyUpBound=e=>this.handleKeyUp(e);onMouseDownBound=e=>this.handleMouseDown(e);onMouseUpBound=e=>this.handleMouseUp(e);onContextMenuBound=e=>e.preventDefault();setStudyMeta(e,t){this.opts.studyBlockLabel=e,this.opts.studyProgressLabel=t}startStudyEncounter(e,t){this.clearEnemies(),this.studyCombatFrozen=!1,this.paused=!1,this.player.restoreResources(!1),this.player.resetPosition(0,-10,0),this.camCtrl.reset(0);const n=this.generatePlanForRegion(e,`study_arena_${e}`);return this.activePlan=n,this.lastPlan=n,this.currentRegionLabel=t??this.displayRegion(e),this.spawnSquadFromPlan(n,0,8,!0),this.player.startEncounterTelemetry(n.encounter_id,n.total_enemies,n.predicted_difficulty),this.showBanner(t??"Encounter Begun","Defeat all enemies in the courtyard.","info",2.4),n}setPaused(e){this.paused=e,e&&this.camCtrl.unlockPointer()}togglePause(){this.paused=!this.paused,this.paused&&this.camCtrl.unlockPointer()}restartFreePlay(){this.paused=!1,this.clearEnemies(),this.activeZone=null,this.activePlan=null,this.player.stopEncounterTelemetry(),this.player.restoreResources(!0),this.player.resetPosition(0,0,Math.PI*.25),this.camCtrl.reset(Math.PI*.25),this.currentRegionLabel="Outpost Courtyard",this.zoneCooldown.clear()}displayRegion(e){if(!this.opts.models)return e.replace(/_/g," ");try{return this.opts.models.regions.get(e).display_name}catch{return e.replace(/_/g," ")}}showBanner(e,t,n,i=3.2){this.bannerTitle=e,this.bannerDetail=t,this.bannerKind=n,this.bannerTimer=i}generatePlanForRegion(e,t){const n=this.opts.models?.regions.get(e)??{region_id:e,display_name:e,environment_type:"temperate_forest",terrain:{foliage_density:.5,elevation_variance:.4,chokepoint_factor:.5,visibility:.6,cover_density:.5},available_factions:["forest_raiders"],allowed_archetypes:["scout","guard"],min_enemies:2,max_enemies:4,min_difficulty:.15,max_difficulty:.75,spawn_zones:[],archetype_caps:{},preferred_archetypes:[],allow_mixed_factions:!1,compatible_faction_pairs:[],default_prior_difficulty:.4},i=Mo(n,this.history,t),r=`${this.opts.mode}_${this.opts.studyBlockIndex??0}_${this.encounterIndexInBlock}_${Math.random().toString(16).slice(2,7)}`;return this.opts.controller.generate(this.opts.playerId,i,null,r)}spawnSquadFromPlan(e,t,n,i){this.clearEnemies();const r=[];for(const[l,c]of Object.entries(e.composition)){const h=e.faction_assignment[l]??"raiders";for(let d=0;d<c;d++)r.push({archId:l,factionId:h})}const a=Math.max(1,r.length),o=Math.min(6.5,2.8+a*.65);r.forEach((l,c)=>{const h=i?Math.PI*(c+.5)/a-Math.PI/2:c/a*Math.PI*2,d=t+Math.sin(h)*o,u=n+Math.cos(h)*(i?2.5:o),m=this.opts.models?.library.get(l.archId)??{archetype_id:l.archId,display_name:l.archId,difficulty_weight:.25,combat_role:"frontline_guard",max_health:100,attack_damage:14,movement_speed:4,attack_range:2.3,attack_cooldown:1.4,detection_radius:16,allowed_regions:[],factions:[l.factionId],behaviour_config:{aggression:.6,flank_tendency:.4,guard_tendency:.4,dodge_tendency:.3},preferred_terrain:"temperate_forest",mobility:.5},_=new Og(`${e.encounter_id}_e${c}`,m,l.factionId,d,u,c,{onHitPlayer:p=>{this.player.receiveDamage(p)},onFeedback:(p,f,g,y)=>{this.floatingText.spawn(p,g.x,2.45,g.z,f,y??.95)}}),v=new zl({roleKey:l.archId,label:m.display_name,showOverheadBar:!0});this.scene.add(v.root),this.enemies.push({sim:_,rig:v})})}resolvePlayerAttack(e,t,n,i){let r=0;for(const a of this.enemies){if(!a.sim.isAlive)continue;if(Math.hypot(a.sim.x-e,a.sim.z-t)<=n+a.sim.radius){if(a.sim.archetype.archetype_id==="scout"&&a.sim.tryEvadeIncomingSwing(Math.random()))continue;const l=a.sim.receiveDamage(i,this.player.x,this.player.z);this.player.recordDamageDealt(l.taken),l.killed&&this.player.recordEnemyDefeated(),r+=1}}r>0&&(this.shakeIntensity=.1,this.shakeTimer=.08)}finishEncounter(e,t){const n=this.activePlan;if(!n)return;this.activePlan=null;const i=this.player.finalizeTelemetry(e,t,this.opts.studySessionId,this.opts.studyConditionId),r=this.skillMean,a=this.skillStd,o=new $l(n.composition,n.faction_assignment),l=this.opts.models?.regions.get(n.region_id),c=l?Mo(l,this.history,n.spawn_zone_id):null;let h={skillMean:this.skillMean,skillStd:this.skillStd,ciLow:this.skillCiLow,ciHigh:this.skillCiHigh,skillShiftProb:0,styleShiftProb:0,behaviour:n.behaviour_estimate};c&&(h=this.opts.controller.update(this.opts.playerId,o,c,i),this.skillMean=h.skillMean,this.skillStd=h.skillStd,this.skillCiLow=h.ciLow,this.skillCiHigh=h.ciHigh,this.skillShiftProb=h.skillShiftProb,this.styleShiftProb=h.styleShiftProb);const d=Ba(i),u=!i.completed||!i.player_survived||d>=.72;this.history.push({encounter_id:n.encounter_id,region_id:n.region_id,composition:{...n.composition},timestamp:new Date().toISOString(),predicted_difficulty:n.predicted_difficulty,completed:e,player_survived:i.player_survived,algorithm_version:n.algorithm_version});const m={idempotency_key:`enc_${this.opts.playerId}_${this.opts.studyBlockIndex??0}_${this.encounterIndexInBlock}`,encounter_id:n.encounter_id,block_index:this.opts.studyBlockIndex??0,encounter_index_in_block:this.encounterIndexInBlock,condition_id:this.opts.studyConditionId??"free_play",algorithm_id:this.opts.controller.algorithmId,algorithm_version:n.algorithm_version,region_id:n.region_id,composition:{...n.composition},composition_signature:n.composition_signature,total_enemies:n.total_enemies,predicted_difficulty:n.predicted_difficulty,target_difficulty:n.target_difficulty,experienced_strain:d,overload_flag:u,difficulty_uncertainty:n.difficulty_uncertainty,tail_risk:n.tail_risk,safe_pool_size:n.safe_pool_size,rejected_unsafe_count:n.rejected_unsafe_count,safety_fallback_triggered:n.safety_fallback_triggered,lookahead_horizon_used:n.lookahead_horizon_used,lookahead_voi:n.lookahead_voi,generation_latency_ms:n.generation_latency_ms,skill_mean_before:r,skill_std_before:a,skill_mean_after:h.skillMean,skill_std_after:h.skillStd,skill_ci_low_after:h.ciLow,skill_ci_high_after:h.ciHigh,skill_shift_prob_after:h.skillShiftProb,style_shift_prob_after:h.styleShiftProb,behaviour_after:h.behaviour,perceived_challenge_rating:null,telemetry:i,novelty_score:n.novelty_score,is_fallback:n.is_fallback,recorded_at:new Date().toISOString()};if(this.encounterIndexInBlock+=1,this.encountersCompleted+=1,this.opts.onEncounterRecorded?.(m),this.opts.mode==="study"){this.studyCombatFrozen=!0,this.camCtrl.unlockPointer(),this.showBanner(e?"Encounter Complete":"Defeated",e?"All enemies cleared. Please answer the brief check.":"You fell in combat. Please answer the brief check.",e?"victory":"defeat",2),this.opts.onStudyEncounterEnded?.({plan:n,telemetry:i,record:m});return}this.activeZone&&this.zoneCooldown.set(this.activeZone.zoneId,10),this.activeZone=null,e?(this.player.restoreResources(!0),this.showBanner("Encounter Cleared",`Defeated ${n.total_enemies} enemies · +100 HP & stamina restored`,"victory",3.4)):t?(this.player.restoreResources(!1),this.showBanner("Encounter Abandoned","Left engagement radius. Adaptation updated.","info",2.8)):(this.player.restoreResources(!0),this.player.resetPosition(0,0,Math.PI*.25),this.camCtrl.reset(Math.PI*.25),this.currentRegionLabel="Outpost Courtyard",this.showBanner("Defeated — Respawned","Returned to Outpost Courtyard with full resources.","defeat",3.5)),this.clearEnemiesAfterDelay()}clearEnemiesAfterDelay(){window.setTimeout(()=>{!this.activePlan&&!this.disposed&&this.clearEnemies()},1100)}clearEnemies(){for(const e of this.enemies)this.scene.remove(e.rig.root),e.rig.dispose();this.enemies.length=0}loop=e=>{if(this.disposed)return;this.rafId=requestAnimationFrame(this.loop);const t=(e-this.lastFrameMs)/1e3;this.lastFrameMs=e;const n=Math.max(.001,Math.min(.05,t));this.paused||(this.elapsedSec+=n,this.stepSimulation(n)),this.renderer.render(this.scene,this.camera),this.updateHud(),this.blockJustPressed=!1,this.attackKeyJustPressed=!1,this.dodgeKeyJustPressed=!1,this.mouseAttackQueued=!1};stepSimulation(e){this.world.windmillBlade&&(this.world.windmillBlade.rotation.z-=e*.55);for(const n of this.world.zoneVisuals){const i=this.zoneCooldown.get(n.zoneId)??0;i>0&&this.zoneCooldown.set(n.zoneId,Math.max(0,i-e));const r=n.ring.material;r.opacity=i>0?.16:.45+.2*Math.sin(this.elapsedSec*2.8);const a=n.beacon.material;a.opacity=i>0?.03:.11+.06*Math.sin(this.elapsedSec*2.1)}if(this.bannerTimer>0&&(this.bannerTimer-=e,this.bannerTimer<=0&&(this.bannerTitle=null,this.bannerDetail=null,this.bannerKind=null)),!this.studyCombatFrozen){const n=this.camCtrl.getForwardXZ(),i=this.camCtrl.getRightXZ(),r=(this.keys.has("KeyD")||this.keys.has("ArrowRight")?1:0)-(this.keys.has("KeyA")||this.keys.has("ArrowLeft")?1:0),a=(this.keys.has("KeyW")||this.keys.has("ArrowUp")?1:0)-(this.keys.has("KeyS")||this.keys.has("ArrowDown")?1:0),o={moveX:r,moveZ:a,attackPressed:this.mouseAttackQueued||this.attackKeyJustPressed,blockHeld:this.mouseBlockHeld||this.keys.has("ShiftLeft")||this.keys.has("ShiftRight"),blockJustPressed:this.blockJustPressed,dodgePressed:this.dodgeKeyJustPressed,cameraForwardX:n.x,cameraForwardZ:n.z,cameraRightX:i.x,cameraRightZ:i.z};if(this.player.update(e,o,this.world.obstacles,St.worldHalfExtent,this.arenaBounds),this.opts.mode==="free_play"&&!this.activePlan&&!this.player.isDead){let c="Outpost Courtyard";for(const h of Xs){const d=Math.hypot(this.player.x-h.center.x,this.player.z-h.center.z);if(d<=h.triggerRadius+10&&(c=h.label),d<=h.triggerRadius&&(this.zoneCooldown.get(h.zoneId)??0)<=0){this.activeZone=h;const u=this.generatePlanForRegion(h.regionId,h.zoneId);this.activePlan=u,this.lastPlan=u,this.spawnSquadFromPlan(u,h.center.x,h.center.z,!1),this.player.startEncounterTelemetry(u.encounter_id,u.total_enemies,u.predicted_difficulty),this.currentRegionLabel=h.label,this.showBanner(`${h.label}`,`${u.total_enemies} enemies engaged!`,"info",2.4);break}}this.activePlan||(this.currentRegionLabel=c)}const l=this.enemies.map(c=>c.sim);for(const c of this.enemies)c.sim.update(e,this.player.x,this.player.z,this.player.isDead,l,this.world.obstacles,St.worldHalfExtent,this.arenaBounds),c.sim.isAlive&&!this.player.isDead&&Ul(this.player,c.sim,.5);for(let c=0;c<this.enemies.length;c++)for(let h=c+1;h<this.enemies.length;h++)this.enemies[c].sim.isAlive&&this.enemies[h].sim.isAlive&&Ul(this.enemies[c].sim,this.enemies[h].sim,.5);this.activePlan&&(this.enemies.filter(h=>h.sim.isAlive).length===0?this.finishEncounter(!0,!1):this.player.isDead?this.finishEncounter(!1,!1):this.opts.mode==="free_play"&&this.activeZone&&Math.hypot(this.player.x-this.activeZone.center.x,this.player.z-this.activeZone.center.z)>St.abandonDistance&&this.finishEncounter(!1,!0))}this.playerRig.updatePose({x:this.player.x,y:this.player.y,z:this.player.z,yawRad:this.player.yawRad,moveSpeed:this.player.moveSpeedCurrent,stridePhase:this.player.stridePhase,attackTimer:this.player.attackTimer,isBlockingOrGuarding:this.player.isBlocking,isDodging:this.player.isDodging,hitFlashTimer:this.player.hitFlashTimer,isDead:this.player.isDead,hpRatio:this.player.health/this.player.maxHealth,time:this.elapsedSec});for(const n of this.enemies){const i=n.sim,r=i.state==="windup"?"!":i.isGuarding?"GUARD":i.isBuffedByCommander?"BUFF":"";n.rig.updatePose({x:i.x,y:0,z:i.z,yawRad:i.yawRad,moveSpeed:i.moveSpeedCurrent,stridePhase:i.stridePhase,attackTimer:i.attackSwingTimer,windupActive:i.state==="windup",isBlockingOrGuarding:i.isGuarding,isDodging:!1,hitFlashTimer:i.hitFlashTimer,isDead:!i.isAlive,deathTimer:i.deathTimer,hpRatio:i.health/i.maxHealth,isBuffed:i.isBuffedByCommander,stateTag:r,time:this.elapsedSec})}this.floatingText.update(e);const t=this.shakeTimer>0?(this.shakeTimer=Math.max(0,this.shakeTimer-e),this.shakeIntensity*(this.shakeTimer/.16)):0;this.camCtrl.update(e,this.player.x,this.player.y,this.player.z,this.world.obstacles,t)}updateHud(){const e=this.enemies.filter(t=>t.sim.isAlive).length;this.hud.update({mode:this.opts.mode,hp:this.player.health,maxHp:this.player.maxHealth,stamina:this.player.stamina,maxStamina:this.player.maxStamina,regionLabel:this.currentRegionLabel,activeEnemies:this.activePlan?e:0,totalEnemies:this.activePlan?.total_enemies??0,bannerTitle:this.bannerTitle,bannerDetail:this.bannerDetail,bannerKind:this.bannerKind,pointerLocked:this.camCtrl.locked,devStatsVisible:this.devStatsVisible,lastPlan:this.lastPlan,skillMean:this.skillMean,skillCiLow:this.skillCiLow,skillCiHigh:this.skillCiHigh,skillShiftProb:this.skillShiftProb,styleShiftProb:this.styleShiftProb,encountersCompleted:this.encountersCompleted,studyBlockLabel:this.opts.studyBlockLabel,studyProgressLabel:this.opts.studyProgressLabel,fallbackWarning:this.lastPlan?.is_fallback??!1,paused:this.paused})}handleResize(){const e=Math.max(1,this.opts.container.clientWidth),t=Math.max(1,this.opts.container.clientHeight);this.camera.aspect=e/t,this.camera.updateProjectionMatrix(),this.renderer.setSize(e,t)}handleKeyDown(e){if((e.code==="Space"||e.code==="ArrowUp"||e.code==="ArrowDown")&&e.preventDefault(),e.code==="Escape"||e.code==="AltLeft"){e.code==="Escape"?this.togglePause():this.camCtrl.unlockPointer();return}if(e.code==="F3"&&this.opts.mode==="free_play"){e.preventDefault(),this.devStatsVisible=!this.devStatsVisible;return}this.keys.has(e.code)||(e.code==="KeyJ"&&(this.attackKeyJustPressed=!0),e.code==="Space"&&(this.dodgeKeyJustPressed=!0),(e.code==="ShiftLeft"||e.code==="ShiftRight")&&(this.blockJustPressed=!0)),this.keys.add(e.code)}handleKeyUp(e){this.keys.delete(e.code)}handleMouseDown(e){this.paused||this.studyCombatFrozen||(e.button===0?(this.camCtrl.locked||this.camCtrl.requestPointerLock(),this.mouseAttackQueued=!0):e.button===2&&(this.mouseBlockHeld=!0,this.blockJustPressed=!0))}handleMouseUp(e){e.button===2&&(this.mouseBlockHeld=!1)}dispose(){this.disposed=!0,this.rafId!==null&&cancelAnimationFrame(this.rafId),window.removeEventListener("resize",this.onResizeBound),window.removeEventListener("keydown",this.onKeyDownBound),window.removeEventListener("keyup",this.onKeyUpBound),this.renderer.domElement.removeEventListener("mousedown",this.onMouseDownBound),window.removeEventListener("mouseup",this.onMouseUpBound),this.renderer.domElement.removeEventListener("contextmenu",this.onContextMenuBound),this.camCtrl.detach(),this.clearEnemies(),this.playerRig.dispose(),this.floatingText.clear(),this.world.dispose(),this.renderer.dispose(),this.renderer.domElement.remove(),this.hud.element.remove()}}const Yi="caper-q-v1.0",ji={background_pre:{questionnaire_id:"background_pre",version:Yi,title:"Playtest Experience Background (Anonymous)",source_type:"researcher_created_exploratory",citation:"Non-PII demographic/gaming familiarity baseline.",instructions:"Please answer a few brief background questions before starting the controls tutorial.",items:[{id:"bg_hours_week",prompt:"Approximately how many hours per week do you play action or adventure video games?",type:"choice",options:["0 hours","1-3 hours","4-10 hours","11-20 hours","21+ hours"],required:!0},{id:"bg_action_rpg_familiarity",prompt:"How familiar are you with third-person melee/dodge action combat games?",type:"likert",min:1,max:7,min_label:"Not at all familiar",max_label:"Very familiar",required:!0},{id:"bg_mouse_kb_comfort",prompt:"How comfortable are you playing 3D games with mouse and keyboard (WASD + Mouse)?",type:"likert",min:1,max:7,min_label:"Not comfortable",max_label:"Very comfortable",required:!0}]},per_encounter_brief:{questionnaire_id:"per_encounter_brief",version:Yi,title:"Quick Encounter Check",source_type:"researcher_created_exploratory",citation:"Neutral single-item challenge probe (pilot-gated).",instructions:"Rate the encounter you just finished before continuing.",items:[{id:"enc_perceived_challenge",prompt:"How challenging did that encounter feel for you right now?",type:"likert",min:1,max:7,min_label:"Far too easy",mid_label:"Just right",max_label:"Far too hard",required:!0}]},post_block_fss_imi:{questionnaire_id:"post_block_fss_imi",version:Yi,title:"Post-Block Gameplay Experience Survey",source_type:"mixed_validated_plus_exploratory",citation:"FSS items 1-16: Rheinberg, Vollmeyer, & Engeser (2003); IMI subscales: selfdeterminationtheory.org; exploratory items labeled separately.",instructions:"Please rate your experience during the session block you just completed.",items:[{id:"fss_1",subscale:"fss_absorption",source_type:"validated_instrument",instrument:"FSS",type:"likert",min:1,max:9,prompt:"I feel just the right amount of challenge.",required:!0},{id:"fss_2",subscale:"fss_fluency",source_type:"validated_instrument",instrument:"FSS",type:"likert",min:1,max:9,prompt:"My thoughts/activities run fluidly and smoothly.",required:!0},{id:"fss_3",subscale:"fss_absorption",source_type:"validated_instrument",instrument:"FSS",type:"likert",min:1,max:9,prompt:"I do not notice time passing.",required:!0},{id:"fss_4",subscale:"fss_fluency",source_type:"validated_instrument",instrument:"FSS",type:"likert",min:1,max:9,prompt:"I have no difficulty concentrating.",required:!0},{id:"fss_5",subscale:"fss_fluency",source_type:"validated_instrument",instrument:"FSS",type:"likert",min:1,max:9,prompt:"My mind is completely clear.",required:!0},{id:"fss_6",subscale:"fss_absorption",source_type:"validated_instrument",instrument:"FSS",type:"likert",min:1,max:9,prompt:"I am totally absorbed in what I am doing.",required:!0},{id:"fss_7",subscale:"fss_fluency",source_type:"validated_instrument",instrument:"FSS",type:"likert",min:1,max:9,prompt:"The right thoughts/movements occur of their own accord.",required:!0},{id:"fss_8",subscale:"fss_fluency",source_type:"validated_instrument",instrument:"FSS",type:"likert",min:1,max:9,prompt:"I know what I have to do each step of the way.",required:!0},{id:"fss_9",subscale:"fss_fluency",source_type:"validated_instrument",instrument:"FSS",type:"likert",min:1,max:9,prompt:"I feel that I have everything under control.",required:!0},{id:"fss_10",subscale:"fss_absorption",source_type:"validated_instrument",instrument:"FSS",type:"likert",min:1,max:9,prompt:"I am completely lost in thought.",required:!0},{id:"fss_11",subscale:"fss_worry",source_type:"validated_instrument",instrument:"FSS",type:"likert",min:1,max:9,prompt:"Something important to me is at stake here.",required:!0},{id:"fss_12",subscale:"fss_worry",source_type:"validated_instrument",instrument:"FSS",type:"likert",min:1,max:9,prompt:"I must not make any mistakes here.",required:!0},{id:"fss_13",subscale:"fss_worry",source_type:"validated_instrument",instrument:"FSS",type:"likert",min:1,max:9,prompt:"I am worried about failing.",required:!0},{id:"fss_14",subscale:"fss_balance",source_type:"validated_instrument",instrument:"FSS",type:"likert",min:1,max:9,min_label:"Too low",mid_label:"Just right",max_label:"Too high",prompt:"Compared to all other activities I pursue, this activity's difficulty is:",required:!0},{id:"fss_15",subscale:"fss_balance",source_type:"validated_instrument",instrument:"FSS",type:"likert",min:1,max:9,min_label:"Too low",mid_label:"Just right",max_label:"Too high",prompt:"I think that my competence in this area is:",required:!0},{id:"fss_16",subscale:"fss_balance",source_type:"validated_instrument",instrument:"FSS",type:"likert",min:1,max:9,min_label:"Easy",mid_label:"Just right",max_label:"Difficult",prompt:"For me personally, the current demands are:",required:!0},{id:"imi_enjoy_1",subscale:"imi_enjoyment",reverse:!1,source_type:"validated_instrument",instrument:"IMI",type:"likert",min:1,max:7,prompt:"I enjoyed doing this activity very much.",required:!0},{id:"imi_enjoy_2",subscale:"imi_enjoyment",reverse:!1,source_type:"validated_instrument",instrument:"IMI",type:"likert",min:1,max:7,prompt:"This activity was fun to do.",required:!0},{id:"imi_enjoy_3_r",subscale:"imi_enjoyment",reverse:!0,source_type:"validated_instrument",instrument:"IMI",type:"likert",min:1,max:7,prompt:"I thought this was a boring activity.",required:!0},{id:"imi_enjoy_4",subscale:"imi_enjoyment",reverse:!1,source_type:"validated_instrument",instrument:"IMI",type:"likert",min:1,max:7,prompt:"I would describe this activity as very interesting.",required:!0},{id:"imi_enjoy_5",subscale:"imi_enjoyment",reverse:!1,source_type:"validated_instrument",instrument:"IMI",type:"likert",min:1,max:7,prompt:"While I was doing this activity, I was thinking about how much I enjoyed it.",required:!0},{id:"imi_comp_1",subscale:"imi_competence",reverse:!1,source_type:"validated_instrument",instrument:"IMI",type:"likert",min:1,max:7,prompt:"I think I am pretty good at this activity.",required:!0},{id:"imi_comp_2",subscale:"imi_competence",reverse:!1,source_type:"validated_instrument",instrument:"IMI",type:"likert",min:1,max:7,prompt:"I was satisfied with my performance at this task.",required:!0},{id:"imi_comp_3_r",subscale:"imi_competence",reverse:!0,source_type:"validated_instrument",instrument:"IMI",type:"likert",min:1,max:7,prompt:"This was an activity that I couldn't do very well.",required:!0},{id:"imi_comp_4",subscale:"imi_competence",reverse:!1,source_type:"validated_instrument",instrument:"IMI",type:"likert",min:1,max:7,prompt:"After working at this activity for awhile, I felt pretty competent.",required:!0},{id:"imi_press_1",subscale:"imi_pressure",reverse:!1,source_type:"validated_instrument",instrument:"IMI",type:"likert",min:1,max:7,prompt:"I felt very tense while doing this activity.",required:!0},{id:"imi_press_2",subscale:"imi_pressure",reverse:!1,source_type:"validated_instrument",instrument:"IMI",type:"likert",min:1,max:7,prompt:"I was anxious while working on this task.",required:!0},{id:"imi_press_3_r",subscale:"imi_pressure",reverse:!0,source_type:"validated_instrument",instrument:"IMI",type:"likert",min:1,max:7,prompt:"I felt relaxed while doing these encounters.",required:!0},{id:"imi_press_4",subscale:"imi_pressure",reverse:!1,source_type:"validated_instrument",instrument:"IMI",type:"likert",min:1,max:7,prompt:"I felt pressured while doing this.",required:!0},{id:"exp_fairness",subscale:"exploratory",source_type:"researcher_created_exploratory",type:"likert",min:1,max:7,prompt:"The combat difficulty during this session block felt fair and reasonable.",required:!0},{id:"exp_variety",subscale:"exploratory",source_type:"researcher_created_exploratory",type:"likert",min:1,max:7,prompt:"The enemy groups across encounters in this block felt varied and distinct.",required:!0},{id:"exp_mental_effort",subscale:"exploratory",source_type:"researcher_created_exploratory",type:"likert",min:1,max:7,prompt:"How much mental effort did this block require?",required:!0},{id:"exp_perceived_challenge",subscale:"exploratory",source_type:"researcher_created_exploratory",type:"likert",min:1,max:7,min_label:"Far too easy",mid_label:"Just right",max_label:"Far too hard",prompt:"Overall, how challenging was this session block?",required:!0}]},final_comparison:{questionnaire_id:"final_comparison",version:Yi,title:"Post-Study Comparison (Neutral Order Labels)",source_type:"researcher_created_exploratory",citation:"Non-leading preference & qualitative feedback.",instructions:"Thinking back across the three gameplay blocks (Part 1, Part 2, and Part 3), please share your overall comparison.",items:[{id:"preferred_block",prompt:"Which gameplay block did you prefer overall?",type:"choice",options:["Part 1","Part 2","Part 3","No preference"],required:!0},{id:"easiest_to_hardest_notice",prompt:"Did any block noticeably stand out in how encounters adapted to you, and why? (Optional)",type:"text",max_length:1200,required:!1},{id:"technical_issues_note",prompt:"Did you experience any lag, bug, or confusing instruction during the session? (Optional)",type:"text",max_length:800,required:!1}]}};function Wn(s){return Math.round(s*1e4)/1e4}function $g(s,e){const t=ji[s];if(!t)throw new Error(`Unknown questionnaire_id '${s}'.`);const n={};for(const r of t.items){const a=e[r.id],o=a==null||typeof a=="string"&&!a.trim();if(r.required&&o)throw new Error(`Missing required questionnaire item '${r.id}'.`);if(!o)if(r.type==="likert"){const l=Number(a);if(!Number.isInteger(l))throw new Error(`Likert item '${r.id}' must be an integer.`);if(l<(r.min??1)||l>(r.max??7))throw new Error(`Likert item '${r.id}' out of range [${r.min}, ${r.max}].`);n[r.id]=l}else if(r.type==="choice"){const l=String(a);if(!r.options?.includes(l))throw new Error(`Choice item '${r.id}' invalid option '${l}'.`);n[r.id]=l}else{const l=String(a).trim();if(l.length>(r.max_length??1e3))throw new Error(`Text item '${r.id}' exceeds ${r.max_length??1e3} characters.`);n[r.id]=l}}const i={};if(s==="post_block_fss_imi"){const r=u=>n[u],a=["fss_2","fss_4","fss_5","fss_7","fss_8","fss_9"].map(r),o=["fss_1","fss_3","fss_6","fss_10"].map(r),l=["fss_11","fss_12","fss_13"].map(r),c=["fss_14","fss_15"].map(r),h=u=>u.reduce((m,_)=>m+_,0)/u.length,d=h(c);i.fss_fluency=Wn(h(a)),i.fss_absorption=Wn(h(o)),i.fss_flow_composite=Wn((a.reduce((u,m)=>u+m,0)+o.reduce((u,m)=>u+m,0))/10),i.fss_worry=Wn(h(l)),i.fss_balance_raw=Wn(d),i.fss_balance_deviation=Wn(Math.abs(d-5));for(const u of["imi_enjoyment","imi_competence","imi_pressure"]){const m=t.items.filter(_=>_.subscale===u).map(_=>{const v=r(_.id);return _.reverse?8-v:v});i[u]=Wn(h(m))}i.exploratory={fairness:r("exp_fairness"),variety:r("exp_variety"),mental_effort:r("exp_mental_effort"),perceived_challenge:r("exp_perceived_challenge")}}return{clean_responses:n,subscales:i}}const Oa=["ABC","ACB","BAC","BCA","CAB","CBA"],Yg={Condition_A:"continuous_dda",Condition_B:"caper_h1",Condition_C:"caper_adaptive_h2"},jg={A:"Condition_A",B:"Condition_B",C:"Condition_C"},Zg={formalCollectionEnabled:!1,ethicsProtocolVersion:"ethics-pending-v1.0",encountersPerBlock:St.studyBlockEncounters,restBreakSeconds:St.studyRestBreakSeconds};function Gl(s){const e=new Uint8Array(6);if(typeof crypto<"u"&&crypto.getRandomValues)crypto.getRandomValues(e);else for(let t=0;t<e.length;t++)e[t]=Math.floor(Math.random()*256);return`${s}_${Array.from(e,t=>t.toString(16).padStart(2,"0")).join("")}`}function Kg(s){const e=s.toUpperCase();if(!Oa.includes(e))throw new Error(`Invalid Latin-square order '${s}'.`);return e.split("").map((t,n)=>{const i=jg[t];return{block_index:n+1,neutral_label:`Part ${n+1}`,condition_id:i,algorithm_id:Yg[i]}})}function Jg(s){return Oa[s%Oa.length]}class Qg{stage="welcome_consent";config;session=null;currentBlockIndex=1;currentEncounterInBlock=0;lastEncounterRecord=null;usedIdempotencyKeys=new Set;constructor(e={}){this.config={...Zg,...e}}startSession(e){if(e.studyTier==="formal"&&!this.config.formalCollectionEnabled)throw new Error("Formal research data collection is disabled pending institutional ethics (IRB) approval. Use Pilot Test or Automated Test mode instead.");if(!e.consentConfirmed||!e.adultAgeConfirmed)throw new Error("Participant consent and adult age confirmation are required.");const t=e.overrideOrder??Jg(e.existingTierSessionCount),n=Kg(t),i=Gl("p"),r=Gl("s"),a=new Date().toISOString();return this.session={schema_version:"caper-web-export-v1.0",participant_id:i,session_id:r,study_tier:e.studyTier,is_automated_test:e.studyTier==="automated_test",condition_order:t,status:"active",block_assignments:n,background:null,encounters:[],questionnaires:[],started_at:a,completed_at:null,withdrawn_at:null,withdrawal_reason:null,consent_metadata:{consent_confirmed:!0,adult_age_confirmed:!0,ethics_status:e.studyTier==="formal"?"ethics_confirmed_by_researcher":"informal_pilot_or_test_only",protocol_version:this.config.ethicsProtocolVersion,consented_at:a}},this.currentBlockIndex=1,this.currentEncounterInBlock=0,this.usedIdempotencyKeys.clear(),this.stage="background_pre",this.session}getCurrentBlock(){if(!this.session)throw new Error("No active study session.");return this.session.block_assignments[this.currentBlockIndex-1]}getRegionForCurrentEncounter(){const e=St.studyBlockRegions;return e[this.currentEncounterInBlock%e.length]}submitQuestionnaire(e,t,n){if(!this.session)throw new Error("No active study session.");const i=$g(e,t),r=e==="post_block_fss_imi"||e==="per_encounter_brief"?this.getCurrentBlock():null,a=e==="per_encounter_brief"?`q_${this.session.session_id}_b${this.currentBlockIndex}_e${this.currentEncounterInBlock}`:`q_${this.session.session_id}_${e}_b${r?.block_index??0}`;if(this.usedIdempotencyKeys.has(a)){const l=this.session.questionnaires.find(c=>c.idempotency_key===a);if(l)return l}const o={idempotency_key:a,questionnaire_id:e,questionnaire_version:Yi,block_index:r?.block_index??null,condition_id:r?.condition_id??null,responses:i.clean_responses,subscales:i.subscales,response_duration_sec:Math.max(0,n),submitted_at:new Date().toISOString()};if(this.usedIdempotencyKeys.add(a),this.session.questionnaires.push(o),e==="background_pre")this.session.background=i.clean_responses,this.stage="tutorial";else if(e==="per_encounter_brief"){const l=i.clean_responses.enc_perceived_challenge;this.lastEncounterRecord&&typeof l=="number"&&(this.lastEncounterRecord.perceived_challenge_rating=l),this.currentEncounterInBlock+=1,this.currentEncounterInBlock>=this.config.encountersPerBlock?this.stage="post_block_survey":this.stage="block_combat"}else e==="post_block_fss_imi"?this.currentBlockIndex>=this.session.block_assignments.length?this.stage="final_comparison":this.stage="rest_break":e==="final_comparison"&&(this.session.status="completed",this.session.completed_at=new Date().toISOString(),this.stage="complete");return o}completeTutorial(){this.currentBlockIndex=1,this.currentEncounterInBlock=0,this.stage="block_intro"}startCurrentBlockCombat(){this.currentEncounterInBlock=0,this.stage="block_combat"}recordEncounterOutcome(e){if(!this.session)throw new Error("No active study session.");this.usedIdempotencyKeys.has(e.idempotency_key)||(this.usedIdempotencyKeys.add(e.idempotency_key),this.session.encounters.push(e)),this.lastEncounterRecord=e,this.stage="encounter_probe"}finishRestBreak(){this.currentBlockIndex+=1,this.currentEncounterInBlock=0,this.stage="block_intro"}withdraw(e="participant_requested"){this.session&&(this.session.status="withdrawn",this.session.withdrawn_at=new Date().toISOString(),this.session.withdrawal_reason=e,this.stage="withdrawn")}}class e_{constructor(e){this.callbacks=e,this.element=document.createElement("div"),this.element.className="study-overlay hidden"}element;restTimerId=null;formOpenedAt=0;show(){this.element.classList.remove("hidden")}hide(){this.clearRestTimer(),this.element.classList.add("hidden")}clearRestTimer(){this.restTimerId!==null&&(window.clearInterval(this.restTimerId),this.restTimerId=null)}render(e){switch(this.clearRestTimer(),this.show(),e.stage){case"welcome_consent":this.renderConsent(e);break;case"background_pre":this.renderQuestionnaire(ji.background_pre,null,"Continue to Controls Practice");break;case"tutorial":this.renderTutorial(e);break;case"block_intro":{const t=e.getCurrentBlock();this.renderBlockIntro(t.neutral_label,t.block_index,e.config.encountersPerBlock);break}case"block_combat":this.hide();break;case"encounter_probe":this.renderQuestionnaire(ji.per_encounter_brief,`${e.getCurrentBlock().neutral_label} — Encounter ${e.currentEncounterInBlock+1} of ${e.config.encountersPerBlock}`,"Next Encounter");break;case"post_block_survey":this.renderQuestionnaire(ji.post_block_fss_imi,`End of ${e.getCurrentBlock().neutral_label} — Short Experience Survey`,"Submit Survey");break;case"rest_break":this.renderRestBreak(e.config.restBreakSeconds,e.currentBlockIndex);break;case"final_comparison":this.renderQuestionnaire(ji.final_comparison,null,"Complete Session");break;case"complete":this.renderComplete(e);break;case"withdrawn":this.renderWithdrawn(e);break}}renderConsent(e){this.element.innerHTML=`
      <div class="study-card wide">
        <div class="study-eyebrow">Research Study Protocol</div>
        <h2>Adaptive Combat Encounter Study</h2>
        <div class="study-notice ${e.config.formalCollectionEnabled?"ok":"warn"}">
          ${e.config.formalCollectionEnabled?"<strong>Formal Collection Enabled:</strong> Institutional ethics approval has been explicitly confirmed by the researcher.":"<strong>Formal Data Collection Disabled by Default:</strong> Formal study collection remains locked pending institutional ethics (IRB) approval. You may run a clearly labeled <em>Pilot Test</em> or <em>Automated Test</em> session (stored strictly separate from formal data)."}
        </div>

        <div class="consent-box">
          <h3>Study Overview &amp; Privacy</h3>
          <ul>
            <li>You will complete <strong>3 short gameplay blocks</strong> labeled neutrally (<em>Part 1, Part 2, Part 3</em>), each containing <strong>${e.config.encountersPerBlock} combat encounters</strong> followed by a brief survey.</li>
            <li>Combat mechanics, visuals, starting health/stamina, and controls remain identical across all three blocks.</li>
            <li><strong>Zero personal information is collected</strong> (no name, email, IP, or account login). You receive a random anonymous identifier.</li>
            <li>All gameplay logs stay client-side in your browser until you choose to export them. You may pause or withdraw at any moment without penalty.</li>
          </ul>
        </div>

        <form class="study-form" id="consentForm">
          <label class="field-label">Session Tier</label>
          <select id="studyTierSelect" class="input-field">
            <option value="pilot" selected>Pilot Test (informal local testing — segregated from formal data)</option>
            <option value="automated_test">Automated / QA Test (non-human verification — segregated)</option>
            <option value="formal" ${e.config.formalCollectionEnabled?"":"disabled"}>Formal Research Study ${e.config.formalCollectionEnabled?"(ethics confirmed)":"(locked pending ethics approval)"}</option>
          </select>

          <details class="researcher-gate">
            <summary>Researcher Ethics Gate (IRB Unlock)</summary>
            <p class="small-muted">Only check this box if institutional ethics approval has been formally granted for this deployment.</p>
            <label class="check-row"><input type="checkbox" id="formalUnlockChk" ${e.config.formalCollectionEnabled?"checked":""} /> Confirm ethics approval &amp; unlock Formal Study tier</label>
          </details>

          <label class="check-row"><input type="checkbox" id="ageChk" required /> I confirm I am 18 years of age or older.</label>
          <label class="check-row"><input type="checkbox" id="consentChk" required /> I understand this study is voluntary, anonymous, and I can stop at any time.</label>

          <div id="consentError" class="form-error hidden"></div>

          <div class="study-actions">
            <button type="button" class="btn-ghost" id="btnConsentBack">Back to Menu</button>
            <button type="submit" class="btn-primary">Continue</button>
          </div>
        </form>
      </div>
    `;const t=this.element.querySelector("#formalUnlockChk"),n=this.element.querySelector("#studyTierSelect");t.addEventListener("change",()=>{const i=n.querySelector('option[value="formal"]');i.disabled=!t.checked,i.textContent=t.checked?"Formal Research Study (ethics confirmed)":"Formal Research Study (locked pending ethics approval)",!t.checked&&n.value==="formal"&&(n.value="pilot")}),this.element.querySelector("#btnConsentBack").addEventListener("click",()=>this.callbacks.onExitToMenu()),this.element.querySelector("#consentForm").addEventListener("submit",async i=>{i.preventDefault();const r=this.element.querySelector("#consentError");r.classList.add("hidden");try{await this.callbacks.onStartConsent({tier:n.value,consentConfirmed:this.element.querySelector("#consentChk").checked,adultAgeConfirmed:this.element.querySelector("#ageChk").checked,enableFormalOverride:t.checked})}catch(a){r.textContent=a.message,r.classList.remove("hidden")}})}renderTutorial(e){const t=e.getCurrentBlock();this.element.innerHTML=`
      <div class="study-card wide">
        <div class="study-eyebrow">Step 2 · Controls Briefing</div>
        <h2>Combat Controls &amp; Rules</h2>
        <div class="tutorial-grid">
          <div class="tut-item"><kbd>WASD / Arrows</kbd><span>Move relative to camera</span></div>
          <div class="tut-item"><kbd>Mouse / RMB Drag</kbd><span>Look around · <kbd>Scroll</kbd> Zoom</span></div>
          <div class="tut-item"><kbd>Left Click / J</kbd><span>Melee Attack (14 stamina, 28 dmg)</span></div>
          <div class="tut-item"><kbd>Right Click / Shift</kbd><span>Hold Block (72% dmg mitigation)</span></div>
          <div class="tut-item"><kbd>Space</kbd><span>Dodge Roll (brief invulnerability)</span></div>
          <div class="tut-item"><kbd>Esc</kbd><span>Pause / Withdraw anytime</span></div>
        </div>
        <p class="small-muted">
          You will play <strong>${e.session?.block_assignments.length??3} blocks</strong> (${t.neutral_label} starts next),
          each with <strong>${e.config.encountersPerBlock} encounters</strong> inside the stone courtyard.
          Your health and stamina refill fully before every encounter.
        </p>
        <div class="study-actions">
          <button type="button" class="btn-ghost" id="btnTutWithdraw">Withdraw</button>
          <button type="button" class="btn-primary" id="btnTutStart">Begin ${t.neutral_label}</button>
        </div>
      </div>
    `,this.element.querySelector("#btnTutWithdraw").addEventListener("click",()=>this.callbacks.onWithdraw(!1)),this.element.querySelector("#btnTutStart").addEventListener("click",()=>this.callbacks.onTutorialComplete())}renderBlockIntro(e,t,n){this.element.innerHTML=`
      <div class="study-card">
        <div class="study-eyebrow">Block ${t} of 3</div>
        <h2>${e}</h2>
        <p>You are about to begin <strong>${e}</strong> (${n} short combat encounters). Each encounter ends when all enemies are defeated or you fall in combat.</p>
        <div class="study-actions">
          <button type="button" class="btn-ghost" id="btnBlkWithdraw">Withdraw</button>
          <button type="button" class="btn-primary" id="btnBlkGo">Start Encounter 1</button>
        </div>
      </div>
    `,this.element.querySelector("#btnBlkWithdraw").addEventListener("click",()=>this.callbacks.onWithdraw(!1)),this.element.querySelector("#btnBlkGo").addEventListener("click",()=>this.callbacks.onStartBlockCombat())}renderRestBreak(e,t){let n=e;this.element.innerHTML=`
      <div class="study-card">
        <div class="study-eyebrow">Rest Break</div>
        <h2>Take a Brief Pause</h2>
        <p>Part ${t} is complete. Relax your hands before starting Part ${t+1}.</p>
        <div class="rest-countdown" id="restCountdown">${n}s</div>
        <div class="study-actions">
          <button type="button" class="btn-ghost" id="btnRestWithdraw">Withdraw</button>
          <button type="button" class="btn-primary" id="btnRestContinue">Continue to Part ${t+1}</button>
        </div>
      </div>
    `;const i=this.element.querySelector("#restCountdown");this.restTimerId=window.setInterval(()=>{n=Math.max(0,n-1),i.textContent=n>0?`${n}s`:"Ready",n===0&&this.clearRestTimer()},1e3),this.element.querySelector("#btnRestWithdraw").addEventListener("click",()=>this.callbacks.onWithdraw(!1)),this.element.querySelector("#btnRestContinue").addEventListener("click",()=>{this.clearRestTimer(),this.callbacks.onFinishRestBreak()})}renderQuestionnaire(e,t,n){this.formOpenedAt=performance.now();const i=e.items.length>6,r=e.items.map(a=>this.renderItemHtml(a)).join("");this.element.innerHTML=`
      <div class="study-card ${i?"wide tall-scroll":""}">
        <div class="study-eyebrow">${t??e.title}</div>
        <h2>${e.title}</h2>
        <p class="small-muted">${e.instructions}</p>
        <form class="study-form" id="qForm">
          ${r}
          <div id="qErr" class="form-error hidden"></div>
          <div class="study-actions">
            <button type="button" class="btn-ghost" id="btnQWithdraw">Withdraw</button>
            <button type="submit" class="btn-primary">${n}</button>
          </div>
        </form>
      </div>
    `,this.element.querySelector("#btnQWithdraw").addEventListener("click",()=>this.callbacks.onWithdraw(!1)),this.element.querySelector("#qForm").addEventListener("submit",a=>{a.preventDefault();const o=this.element.querySelector("#qErr");o.classList.add("hidden");const l=new FormData(a.currentTarget),c={};for(const h of e.items){const d=l.get(h.id);d===null||d===""?c[h.id]=void 0:h.type==="likert"?c[h.id]=Number(d):c[h.id]=String(d)}try{const h=(performance.now()-this.formOpenedAt)/1e3;this.callbacks.onQuestionnaireSubmitted(e.questionnaire_id,c,h)}catch(h){o.textContent=h.message,o.classList.remove("hidden")}})}renderItemHtml(e){if(e.type==="likert"){const t=e.min??1,n=e.max??7,i=[];for(let r=t;r<=n;r++)i.push(`
          <label class="likert-pill">
            <input type="radio" name="${e.id}" value="${r}" ${e.required?"required":""} />
            <span>${r}</span>
          </label>
        `);return`
        <div class="q-item">
          <div class="q-prompt">${e.prompt}</div>
          <div class="likert-row">${i.join("")}</div>
          <div class="likert-anchors">
            <span>${e.min_label??(t===1?"Not at all":String(t))}</span>
            <span>${e.mid_label??""}</span>
            <span>${e.max_label??"Very much"}</span>
          </div>
        </div>
      `}if(e.type==="choice"){const t=(e.options??[]).map(n=>`<option value="${n}">${n}</option>`).join("");return`
        <div class="q-item">
          <label class="q-prompt" for="${e.id}">${e.prompt}</label>
          <select id="${e.id}" name="${e.id}" class="input-field" ${e.required?"required":""}>
            <option value="">Select an option...</option>
            ${t}
          </select>
        </div>
      `}return`
      <div class="q-item">
        <label class="q-prompt" for="${e.id}">${e.prompt}</label>
        <textarea id="${e.id}" name="${e.id}" class="input-field" rows="3" maxlength="${e.max_length??1e3}" placeholder="Optional comment..."></textarea>
      </div>
    `}renderComplete(e){const t=e.session;this.element.innerHTML=`
      <div class="study-card">
        <div class="study-eyebrow">Session Saved Locally</div>
        <h2>Thank You for Participating</h2>
        <p>Your anonymous session (<strong>${t.participant_id}</strong>, tier: <code>${t.study_tier}</code>) recorded <strong>${t.encounters.length} encounters</strong> and <strong>${t.questionnaires.length} survey submissions</strong>.</p>
        <p class="small-muted">Because this app runs entirely client-side on GitHub Pages, please download your session JSON export and share it with the researcher.</p>
        <div class="study-actions">
          <button type="button" class="btn-primary" id="btnDownloadEnd">Download Session JSON</button>
          <button type="button" class="btn-ghost" id="btnFinishMenu">Return to Menu</button>
        </div>
      </div>
    `,this.element.querySelector("#btnDownloadEnd").addEventListener("click",()=>this.callbacks.onExportSession()),this.element.querySelector("#btnFinishMenu").addEventListener("click",()=>this.callbacks.onExitToMenu())}renderWithdrawn(e){this.element.innerHTML=`
      <div class="study-card">
        <div class="study-eyebrow">Withdrawn</div>
        <h2>Session Ended</h2>
        <p>Your participation has stopped. Session <strong>${e.session?.participant_id??""}</strong> is marked as withdrawn.</p>
        <div class="study-actions">
          <button type="button" class="btn-danger" id="btnPurgeLocal">Delete Local Session Copy</button>
          <button type="button" class="btn-primary" id="btnWithdrawMenu">Return to Menu</button>
        </div>
      </div>
    `,this.element.querySelector("#btnPurgeLocal").addEventListener("click",()=>this.callbacks.onWithdraw(!0)),this.element.querySelector("#btnWithdrawMenu").addEventListener("click",()=>this.callbacks.onExitToMenu())}}function Wl(s){const e=new Uint8Array(6);return crypto.getRandomValues(e),`${s}_${Array.from(e,t=>t.toString(16).padStart(2,"0")).join("")}`}class t_{appEl;models=null;modelState="loading";modelMsg="Loading trained Random Forest models (v3 100-tree + v1 80-tree)...";activeGame=null;studyUI=null;freePlaySession=null;gameContainer=null;constructor(e){this.appEl=e,this.renderLanding(),this.initModels()}async initModels(){try{this.models=await ah(),this.modelState="ready",this.modelMsg=`Models ready · v3 (${this.models.modelV3.nEstimators} trees) & v1 (${this.models.modelV1.nEstimators} trees) loaded client-side`}catch(t){this.models=null,this.modelState="fallback",this.modelMsg=`Model load failed (${t.message}) — static offline fallback active`}const e=this.appEl.querySelector("#modelStatus");e&&(e.className=`model-status ${this.modelState}`,e.textContent=this.modelMsg)}teardownActive(){this.activeGame?.dispose(),this.activeGame=null,this.gameContainer?.remove(),this.gameContainer=null,this.studyUI?.hide(),this.studyUI?.element.remove(),this.studyUI=null}renderLanding(){this.teardownActive(),this.appEl.innerHTML=`
      <main class="landing-screen">
        <div class="landing-inner">
          <div class="landing-hero">
            <div class="landing-badge">Browser Research Prototype · Client-Side Three.js</div>
            <h1>CAPER</h1>
            <p class="landing-sub">
              Adaptive Combat Encounter Generation powered by Bayesian skill estimation, uncertainty-aware difficulty
              modeling, and selective two-step value-of-information planning — running entirely in your browser.
            </p>
            <div id="modelStatus" class="model-status ${this.modelState}">${this.modelMsg}</div>
          </div>

          <section class="mode-grid">
            <article class="mode-card">
              <div class="mode-tag">Open Exploration</div>
              <h3>Free Play</h3>
              <p>
                Explore all four regions — Northern Forest, Rocky Mountains, Ancient Ruins, and Village Outskirts —
                with live CAPER adaptation and an optional <strong>F3</strong> adaptation inspector.
              </p>
              <button class="btn-primary" id="btnFreePlay">Play Free Play</button>
            </article>

            <article class="mode-card">
              <div class="mode-tag">Controlled Protocol</div>
              <h3>Research Study</h3>
              <p>
                Blinded three-block within-subjects crossover evaluation with Latin-square counterbalancing,
                neutral <em>Part 1 / 2 / 3</em> labels, FSS-16 &amp; IMI-13 questionnaires, and anonymous JSON export.
              </p>
              <button class="btn-secondary" id="btnStudy">Enter Study Mode</button>
            </article>

            <article class="mode-card">
              <div class="mode-tag">Analysis &amp; Export</div>
              <h3>Researcher Dashboard</h3>
              <p>
                Import one or more participant JSON session exports, inspect skill curves, adaptation error,
                overload rates, latency, and questionnaires, and export consolidated CSV/JSON datasets.
              </p>
              <button class="btn-secondary" id="btnDashboard">Open Dashboard</button>
            </article>
          </section>

          <footer class="landing-disclaimer">
            <strong>Ethics &amp; Data Notice:</strong> Formal human-subject data collection is <strong>disabled by default</strong>
            pending institutional ethics (IRB) approval. Free Play, Pilot Test, and Automated Test logs are stored locally
            in your browser and strictly segregated from formal study records. No names, emails, or PII are collected.
          </footer>
        </div>
      </main>
    `,this.appEl.querySelector("#btnFreePlay").addEventListener("click",()=>this.startFreePlay()),this.appEl.querySelector("#btnStudy").addEventListener("click",()=>this.startStudy()),this.appEl.querySelector("#btnDashboard").addEventListener("click",()=>void this.openDashboard())}startFreePlay(){this.teardownActive();const e=Wl("fp"),t=Wl("s"),n=new Date().toISOString();this.freePlaySession={schema_version:"caper-web-export-v1.0",participant_id:e,session_id:t,study_tier:"free_play",is_automated_test:!1,condition_order:null,status:"active",block_assignments:[],background:null,encounters:[],questionnaires:[],started_at:n,completed_at:null,withdrawn_at:null,withdrawal_reason:null};const i=document.createElement("div");i.className="game-container",this.appEl.innerHTML="",this.appEl.appendChild(i),this.gameContainer=i;const r=So(this.models?"caper_adaptive_h2":"offline_fallback",this.models);this.activeGame=new Vl({container:i,mode:"free_play",models:this.models,controller:r,playerId:e,onEncounterRecorded:a=>{this.freePlaySession&&(this.freePlaySession.encounters.push(a),kn(this.freePlaySession))},onExportFreePlay:()=>{this.freePlaySession&&bo(this.freePlaySession)},onExitToMenu:()=>{this.freePlaySession&&this.freePlaySession.encounters.length>0&&(this.freePlaySession.status="completed",this.freePlaySession.completed_at=new Date().toISOString(),kn(this.freePlaySession)),this.renderLanding()}})}startStudy(){this.teardownActive();const e=new Qg;this.appEl.innerHTML="";const t=document.createElement("div");t.className="game-container",this.appEl.appendChild(t),this.gameContainer=t;const n=new e_({onStartConsent:async({tier:i,consentConfirmed:r,adultAgeConfirmed:a,enableFormalOverride:o})=>{e.config.formalCollectionEnabled=o;const l=await Jl(i),c=e.startSession({studyTier:i,consentConfirmed:r,adultAgeConfirmed:a,existingTierSessionCount:l.length});await kn(c),n.render(e)},onQuestionnaireSubmitted:(i,r,a)=>{e.submitQuestionnaire(i,r,a),e.session&&kn(e.session),e.stage==="block_combat"?(n.hide(),this.launchOrAdvanceStudyCombat(e,n)):((e.stage==="post_block_survey"||e.stage==="rest_break"||e.stage==="final_comparison"||e.stage==="complete")&&(e.stage==="rest_break"||e.stage==="final_comparison"||e.stage==="complete")&&(this.activeGame?.dispose(),this.activeGame=null),n.render(e))},onTutorialComplete:()=>{e.completeTutorial(),n.render(e)},onStartBlockCombat:()=>{e.startCurrentBlockCombat(),n.hide(),this.launchOrAdvanceStudyCombat(e,n)},onFinishRestBreak:()=>{e.finishRestBreak(),n.render(e)},onExportSession:()=>{e.session&&bo(e.session)},onWithdraw:async i=>{if(this.activeGame?.dispose(),this.activeGame=null,i&&e.session){await Ql(e.session.session_id),this.renderLanding();return}e.withdraw("participant_requested"),e.session&&await kn(e.session),n.render(e)},onExitToMenu:()=>this.renderLanding()});this.studyUI=n,this.appEl.appendChild(n.element),n.render(e)}launchOrAdvanceStudyCombat(e,t){const n=e.getCurrentBlock(),i=e.session,r=`Encounter ${e.currentEncounterInBlock+1} / ${e.config.encountersPerBlock}`;if(!this.activeGame&&this.gameContainer){const o=`${i.participant_id}_b${n.block_index}`,l=So(this.models?n.algorithm_id:"offline_fallback",this.models);this.activeGame=new Vl({container:this.gameContainer,mode:"study",models:this.models,controller:l,playerId:o,studySessionId:i.session_id,studyConditionId:n.condition_id,studyBlockIndex:n.block_index,studyBlockLabel:n.neutral_label,studyProgressLabel:r,onStudyEncounterEnded:({record:c})=>{e.recordEncounterOutcome(c),e.session&&kn(e.session),t.render(e)},onWithdrawStudy:()=>{this.activeGame?.dispose(),this.activeGame=null,e.withdraw("participant_requested"),e.session&&kn(e.session),t.render(e)},onExitToMenu:()=>this.renderLanding()})}this.activeGame?.setStudyMeta(n.neutral_label,r);const a=e.getRegionForCurrentEncounter();this.activeGame?.startStudyEncounter(a,`${n.neutral_label} · Encounter ${e.currentEncounterInBlock+1}`)}async openDashboard(){this.teardownActive(),this.appEl.innerHTML="";const e=new fh(()=>this.renderLanding());this.appEl.appendChild(e.element),await e.open()}}const Xl=document.getElementById("app");Xl&&new t_(Xl);
