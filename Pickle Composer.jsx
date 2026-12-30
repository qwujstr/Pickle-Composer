/* Pickle Composer 2.1 | EffectCraft 0.27 | ScriptUI Panels
   File > Scripts > Install ScriptUI Panel... > Window > Pickle Composer.jsx
   Native effects. Optional local Clips folder. No network required. */
(function (host) {
"use strict";
var TR="Transitions", TY="Title styles", TA="Text motion", IN="Enter", ID="Idle", OUT="Exit",
    D3="3D", LIGHT="Lighting", OVL="Overlays", GR="Color grades", FX="Effects";
var groups=[TR,TY,TA,IN,ID,OUT,D3,LIGHT,OVL,GR,FX], presets=[], white="ffffff", ink="101117";
function add(cat,name,tags,run,label) {
    presets.push({index:presets.length,cat:cat,name:name,words:(name+" "+cat+" "+tags).toLowerCase(),run:run,label:label});
}
function limit(v,a,b){return Math.min(b,Math.max(a,v));}
function rgb(h){return [0,2,4].map(function(i){return parseInt(h.substr(i,2),16)/255;});}
function check(pass,s){if(!pass)throw new Error(s);}
function path(g,key){
    String(key).split("/").forEach(function(k){
        g=g.property(/^\d+$/.test(k)?Number(k):k);
        check(g,"Missing control "+k);
    });
    return g;
}
function set(g,options){
    Object.keys(options||{}).forEach(function(k){path(g,k).setValue(options[k]);});
    return g;
}
function effect(l,n,opts) {
    var f=l.Effects.addProperty(n);
    check(f,"Missing effect "+n);
    f.name="PC · "+n;
    return set(f,opts);
}
function segment(a,b){return {a:a,b:b};}
function key(p,s,points) {
    // Times in normalized segment space. No changes to neighbouring keys.
    for(var j=0;j<points.length;j+=2)
        p.setValueAtTime(s.a+(s.b-s.a)*points[j],points[j+1]);
}
function blend(a,b,t){
    if(typeof a==="number")return a+(b-a)*t;
    return a.map(function(v,i){return v+(b[i]-v)*t;});
}
function ease(p,s,a,b){
    key(p,s,[0,a,.2,blend(a,b,.055),.37,blend(a,b,.22),.63,blend(a,b,.78),.8,blend(a,b,.945),1,b]);
}
function pulse(p,s,v,base,peak){
    if(base===undefined)base=0;
    var m=peak||.5;
    key(p,s,[0,base,m*.55,blend(base,v,.16),m,v,m+(1-m)*.45,blend(base,v,.16),1,base]);
}
function timed(l,s,name){
    l.name="PC · "+name;
    l.outPoint=s.b;
    l.inPoint=s.a;
    return l;
}
function solid(x,s,color,name) {
    return timed(x.c.layers.addSolid(rgb(color),"PC · "+name,x.w,x.h,1,x.c.duration),s,name);
}
function where(x,px,py){return [x.w*px,x.h*py,0];}
function selectOnly(c,list){
    c.selectedLayers.forEach(function(l){l.selected=false;});
    list.forEach(function(l){l.selected=true;});
}
function validLayer(l) {
    check(l instanceof AVLayer && !(l instanceof CameraLayer) && !(l instanceof LightLayer),"Select visual layers");
    check(!l.locked,"Unlock the layer first");
}
function span(x,l,exit) {
    var a=Math.max(0,l?l.inPoint:0), b=Math.min(x.c.duration,l?l.outPoint:x.c.duration);
    if(exit) return segment(Math.max(a,b-x.d),b-x.frame);
    a=Math.max(a,x.now);
    return segment(a,Math.min(b,a+x.d));
}
function usable(x,s){check(s.b-s.a>=x.frame*1.9,"Need at least two frames");return s;}
function apply(p,opt) {
    var c=app.project.activeItem;
    check(c instanceof CompItem,"Open a composition");
    var x={c:c,w:c.width,h:c.height,unit:Math.min(c.width,c.height)/1080,frame:c.frameDuration,
        now:Math.max(0,c.time),d:opt.d,k:opt.k,txt:opt.txt||"",layers:c.selectedLayers,created:[],name:p.name};
    x.d=Math.max(3,Math.round(x.d/x.frame))*x.frame;
    check(isFinite(x.d)&&x.d<=60&&x.k>0&&x.k<=2,"Check duration and strength");
    if(p.cat!==OVL && p.cat!==TY)check(x.layers.length,"Select a layer");
    if(p.cat!==OVL)x.layers.forEach(validLayer);
    app.beginUndoGroup("Pickle Composer · "+p.name);
    try {
        p.run(x);
        selectOnly(c,x.created.length?x.created:x.layers);
        return x.note||"Applied · "+p.name;
    } finally { app.endUndoGroup(); }
}

// Transitions. The upper layer supplies alpha. A short adjustment layer
// isolates lens, motion and light effects from the rest of the timeline.
function pair(x){
    check(x.layers.length===2,"Select two layers");
    var a=x.layers[0],b=x.layers[1],t,top,mask,rev,s;
    if(a.inPoint>b.inPoint || (a.inPoint===b.inPoint && a.index<b.index)){t=a;a=b;b=t;}
    top=a.index<b.index?a:b;
    var left=Math.max(0,a.inPoint,b.inPoint),right=Math.min(x.c.duration,a.outPoint,b.outPoint);
    if(right-left>=x.frame*1.9){
        var d=Math.min(right-left,x.d);
        t=limit(x.now,left,right-d);
        s=segment(t,t+d); mask=top; rev=top===b;
    }else{
        check(Math.abs(a.outPoint-b.inPoint)<x.frame*.5,"Overlap or join the clips");
        t=b.inPoint;
        s=usable(x,segment(t,Math.min(t+x.d,b.outPoint,x.c.duration)));
        // Freeze only the outgoing copy. Leave source clip timing and audio intact.
        check(a.effectsActive,"Enable FX on the first layer");
        mask=a.duplicate();
        if(mask.canSetTimeRemapEnabled){
            if(!mask.timeRemapEnabled)mask.timeRemapEnabled=true;
            var r=mask.property("ADBE Time Remapping");
            var hold=r.valueAtTime(Math.max(a.inPoint,t-x.frame),false);
            if(r.expressionEnabled)r.expressionEnabled=false;
            for(var j=r.numKeys;j>0;j--)r.removeKey(j);
            r.setValueAtTime(t,hold);r.setValueAtTime(s.b,hold);
        }
        mask.audioEnabled=false;
        timed(mask,s,"Hold · "+x.name);
        if(mask.index>b.index)mask.moveBefore(b);
        top=mask;rev=false;x.note="Cut · last frame held";
    }
    check(mask.effectsActive,"Enable FX on the top layer");
    x.s=s;x.top=top;x.mask=mask;x.reverse=rev;
}
function cover(x,n,v) {
    var p=effect(x.mask,n||"Transform",v).property(n?1:9);
    var first=x.reverse?100:0;
    if(!n)first=100-first;
    ease(p,x.s,first,100-first);
}
function adjustment(x){
    if(!x.adj){
        x.adj=solid(x,x.s,white,x.name);
        x.adj.adjustmentLayer=true;
        if(x.adj.index+1!==x.top.index)x.adj.moveBefore(x.top);
    }
    return x.adj;
}
function burst(x,n,i,v,opts,base,peak){
    var f=effect(adjustment(x),n,opts);
    pulse(path(f,i),x.s,v,base,peak);
    return f;
}
function flash(x,n){burst(x,"Exposure","2/1",n*x.k);}
function fringe(x,n){
    var f=burst(x,"VR Chromatic Aberrations",6,n*x.k,{9:28});
    pulse(f.property(8),x.s,-n*x.k);
}
function shine(x,n,col){
    burst(x,"Glow",4,n*x.k,{2:34,3:56*x.unit,7:col?2:1,13:rgb(col||white),14:rgb(col||white)});
}
function blur(x,n){burst(x,"Gaussian Blur",1,n*x.unit*x.k,{3:true});}
function streak(x,n,angle){burst(x,"Directional Blur",2,n*x.unit*x.k,{1:angle});}
function lens(x,n,u,v){burst(x,"Fast Radial Blur",2,Math.min(100,n*x.k),{1:[x.w*u,x.h*v]});}
function zoom(x,n,rot) {
    var f=burst(x,"Transform",4,100+n*x.k,{},100);
    if(rot)pulse(f.property(8),x.s,rot*x.k);
    return f;
}
function smear(x,angle,reach,tilt) {
    var a=angle*Math.PI/180,dx=Math.cos(a)*x.w*reach*x.k,dy=Math.sin(a)*x.h*reach*x.k;
    // Overscan covers both crops, even in vertical comps.
    var f=zoom(x,reach*216+(tilt?40:4),tilt),u=x.w/2,v=x.h/2;
    key(f.property(2),x.s,[0,[u,v],.28,[u+dx*.13,v+dy*.13],.49,[u+dx,v+dy],
        .51,[u-dx,v-dy],.72,[u-dx*.13,v-dy*.13],1,[u,v]]);
    streak(x,140+reach*400,angle+90);
}
function wobble(x,n,size,mode){
    var f=burst(x,"Turbulent Displace",2,n*x.k*x.unit,{1:mode||1,3:Math.max(2,size*x.unit),8:2});
    key(f.property(6),x.s,[0,0,1,164]);
}
function flare(x,col,angle,power){
    var f=burst(x,"Lens Flare",2,power*x.k,{3:2,5:angle,6:165,7:rgb(col),8:rgb(col)});
    ease(f.property(1),x.s,[0,x.h*.72],[x.w,x.h*.28]);
}
function cross(name,tags,action) {
    add(TR,name,tags,function(x){pair(x);cover(x);action(x);});
}
function wipe(name,tags,n,opts,action) {
    add(TR,name,"wipe маска шторка "+tags,function(x){
        pair(x);cover(x,n,typeof opts==="function"?opts(x):opts);
        if(action)action(x);
    });
}
// Catalog: each recipe combines a specific trajectory, mask and/or optical treatment.
cross("Punch In","зум наезд zoom beast",function(x){zoom(x,62);lens(x,49,.5,.5);});
cross("Crash Focus","наезд фокус зум zoom",function(x){zoom(x,105);blur(x,32);flash(x,.6);});
cross("Double Tap","двойной удар пульс zoom зум",function(x){
    var f=effect(adjustment(x),"Transform");
    key(f.property(4),x.s,[0,100,.2,100+18*x.k,.32,100,.51,100+52*x.k,.79,100+3*x.k,1,100]);fringe(x,16);
});
cross("Anchor Left","зум влево zoom",function(x){zoom(x,40);lens(x,78,.12,.5);});
cross("Sky Dive","зум сверху zoom",function(x){zoom(x,80,-6);lens(x,65,.5,.14);flash(x,1.1);});
cross("Floor Drop","зум вниз zoom",function(x){zoom(x,95,3);lens(x,88,.5,.93);streak(x,100,0);});
cross("Supernova","зум свет звезда zoom",function(x){lens(x,95,.5,.5);shine(x,2.6);flash(x,2);});
cross("Anamorphic Rush","растяжение зум zoom",function(x){var f=zoom(x,12);f.property(3).setValue(false);pulse(f.property(5),x.s,100+108*x.k,100);streak(x,190,90);});
cross("Tunnel RGB","зум хроматика zoom",function(x){zoom(x,57);lens(x,62,.5,.5);fringe(x,53);});
cross("Snap Back","зум отскок zoom",function(x){var f=effect(adjustment(x),"Transform");key(f.property(4),x.s,[0,100,.3,100+42*x.k,.5,100,.66,100+18*x.k,1,100]);blur(x,20);});
cross("Neon Dive","зум неон zoom",function(x){zoom(x,76,9);shine(x,2,"30caff");lens(x,38,.78,.45);});
cross("Impact Shake","дрожь удар тряска shake",function(x){var f=zoom(x,48);var a=[.5,.5,.49,.52,.54,.43,.45,.55,.54,.48,.49,.51,.5,.5],k=[];
    for(var i=0;i<a.length;i+=2)k.push(i/12,[x.w*(.5+(a[i]-.5)*x.k),x.h*(.5+(a[i+1]-.5)*x.k)]);
    key(f.property(2),x.s,k);blur(x,13);});
[
 ["Whip Right",0,.29,0,"вправо"],["Whip Left",180,.29,0,"влево"],["Whip Up",-90,.25,0,"вверх"],
 ["Whip Down",90,.25,0,"вниз"],["Slash NE",-35,.2,9,"диагональ"],["Slash SW",145,.2,-9,"диагональ"],
 ["Bank Left",206,.15,15,"наклон"],["Bank Right",26,.15,-15,"наклон"],["Speed Rail",0,.35,0,"свет"],
 ["Chromatic Pan",180,.19,0,"rgb хроматика"],["Elevator",90,.33,0,"лифт"],["Handheld",-10,.12,6,"плечо"]
].forEach(function(a,i){cross(a[0],"whip панорама сдвиг смаз "+a[4],function(x){
    smear(x,a[1],a[2],a[3]);if(i===8)flash(x,1.8);if(i===9)fringe(x,40);if(i===10)lens(x,47,.5,.8);if(i===11)wobble(x,14,280);
});});
[
 ["Spin CW",62,35],["Spin CCW",-62,35],["Barrel Roll",174,72],["Half Twist",-130,51],
 ["Shutter Roll",32,18],["Prism Spin",-43,44],["Orbit Sun",24,20],["Vinyl Scratch",-20,14],
 ["Storm Eye",92,42],["Orbit Ice",-84,26]
].forEach(function(a,i){cross(a[0],"spin вращение поворот вихрь",function(x){
    zoom(x,122,a[1]);burst(x,"Radial Blur",1,a[2]*x.k,{3:1});
    if(i===4)flash(x,-2);if(i===5)fringe(x,48);if(i===6)flare(x,"ffd388",20,160);
    if(i===7)streak(x,114,62);if(i===8)wobble(x,44,240);if(i===9)shine(x,1.7,"84ddff");
});});
cross("Fish Eye","линза рыбий глаз",function(x){burst(x,"Optics Compensation",1,Math.min(149,104*x.k));lens(x,30,.5,.5);});
cross("Concave","вогнутая линза",function(x){zoom(x,80);burst(x,"Optics Compensation",1,Math.min(140,90*x.k),{2:true});});
cross("Liquid Glass","вода стекло",function(x){wobble(x,95,280,4);blur(x,15);fringe(x,13);});
cross("Heat Haze","жара марево",function(x){wobble(x,60,100,7);flash(x,1.2);});
cross("Cloud Gold","пыль жёлтый дым желтый beast",function(x){wobble(x,120,360,2);blur(x,65);shine(x,2.7,"ffca17");});
cross("Riptide","волна вода",function(x){burst(x,"Ripple",6,49*x.k*x.unit,{1:100,5:80*x.unit});fringe(x,19);});
cross("Jelly Melt","волна желе",function(x){burst(x,"Wave Warp",2,85*x.k*x.unit,{3:Math.max(16,430*x.unit),4:12,6:2});blur(x,15);});
cross("Elastic Lens","линза пружина",function(x){burst(x,"Bulge",4,2.3*x.k,{1:x.w*.52,2:x.h*.52,7:true});lens(x,38,.5,.5);});
cross("Vortex","воронка закручивание",function(x){burst(x,"Twirl",1,265*x.k,{2:96});blur(x,18);});
cross("Counter Vortex","воронка обратная",function(x){burst(x,"Twirl",1,-350*x.k,{2:82});fringe(x,31);});
cross("Orbit Lens","линза сфера",function(x){burst(x,"Spherize",1,490*x.unit*x.k);shine(x,.8);});
cross("Silk Fold","складка ткань",function(x){wobble(x,100,560,8);streak(x,140,90);});
[
 ["Packet Loss",65,4,110,10,15],["VHS Tear",38,13,80,0,60],["Signal Cut",95,23,0,90,35],
 ["Data Storm",90,40,125,50,80],["Pixel Drift",48,5,20,80,0],["Screen Error",80,7,150,0,45]
].forEach(function(a,i){cross(a[0],"glitch глитч помехи vhs",function(x){
    var f=burst(x,"VR Digital Glitch",6,a[1]*x.k,{7:10,8:a[2],"15/1":a[3],"15/2":a[4],19:a[5],25:13+i});
    key(f.property(9),x.s,[0,0,1,280]);if(i===1)wobble(x,30,26,8);if(i===3)flash(x,-1);if(i===5)fringe(x,54);
});});
cross("RGB Split","глитч хроматика сдвиг",function(x){fringe(x,83);streak(x,55,90);});
cross("Scan Break","скан полосы глитч",function(x){wobble(x,86,12,8);fringe(x,28);});
cross("TV Off","экран телевизор выключение",function(x){var f=burst(x,"Transform",4,1,{3:false},100);pulse(f.property(5),x.s,74,100);flash(x,2.3);});
cross("Digital Snow","шум помехи глитч",function(x){burst(x,"Noise",1,92*x.k,{2:false});blur(x,13);});
cross("Thermal","тепловизор глитч",function(x){burst(x,"Tint",3,100*x.k,{1:rgb("150045"),2:rgb("ff8626")});fringe(x,20);});
cross("Pixel Crush","пиксели мозаика",function(x){var f=burst(x,"Mosaic",1,18,{3:true},Math.min(x.w,4000));pulse(f.property(2),x.s,12,Math.min(x.h,4000));flash(x,.8);});
[
 ["White Flash",3.8],["Dip to Black",-9],["Silver Fade",-2.2],["Burn Amber",1.3,"ffb449"],
 ["Ice Spark",1.8,"87dcff"],["Ruby Burst",1.2,"ff2455"],["Lilac Mist",.6,"bb8aff"],
 ["Neon Lime",.75,"a3ff26"],["Anamorphic Sun",.8,"ffdb9e"],["Blue Streak",.3,"407cff"]
].forEach(function(a,i){cross(a[0],"свет вспышка засветка flash блик "+(i===1?"чёрный черный затемнение":""),function(x){
    flash(x,a[1]);if(i===2)burst(x,"Tint",3,100);
    if(i>=3 && i<8){shine(x,2.7,a[2]);if(i===3)wobble(x,45,190);if(i===4)streak(x,132,0);
        if(i===5)zoom(x,24);if(i===6)blur(x,59);if(i===7)fringe(x,35);}
    if(i>7)flare(x,a[2],i===8?30:0,193);
});});
cross("35mm Burn","плёнка пленка засветка",function(x){burst(x,"Film Burn",1,85*x.k,{2:[x.w*.22,x.h*.65],3:32});});
cross("Gate Weave","киноплёнка засветка",function(x){burst(x,"Film Burn",1,56*x.k,{2:[x.w*.86,x.h*.18],3:13});streak(x,203,0);});
cross("Focus Pull","расфокус блюр размытие",function(x){blur(x,82);});
cross("Dream Bloom","свечение сон размытие",function(x){blur(x,33);shine(x,2);});
cross("Polar Rays","лучи свет",function(x){burst(x,"Light Rays",1,294*x.k,{3:275*x.unit});lens(x,32,.5,.5);});
[
 ["Card West",78,0],["Card East",-78,0],["Ceiling Flip",0,83],["Hinge Down",0,-83],
 ["Isometric Turn",50,32],["Box Unfold",-45,-49],["Deep Dolly",0,0,94],["Swing Lens",-31,26,-24]
].forEach(function(a,i){cross(a[0],"3d карточка перспектива флип поворот",function(x){
    var f=effect(adjustment(x),"Basic 3D",{4:true});
    if(a[1])pulse(f.property(1),x.s,a[1]);if(a[2])pulse(f.property(2),x.s,a[2]);
    if(a[3])pulse(f.property(3),x.s,a[3]);if(i<4)streak(x,79,i<2?90:0);
    if(i===4)shine(x,1.6);if(i===5)flash(x,-2);if(i>=6)lens(x,62,.5,.5);
});});
[["Razor",90,1],["Reverse Cut",-90,1],["Curtain",0,68],["Lift",180,32],
 ["Oblique",52,9],["Frost Edge",124,420],["Light Slash",-48,150],["Velvet",-135,620]].forEach(function(a,i){
    wipe(a[0],"линейная диагональ","Linear Wipe",function(x){return {2:a[1],3:a[2]*x.unit*x.k};},
        i===6?function(x){shine(x,1.7);}:i===7?function(x){blur(x,25);}:null);
});
[["Dial",0,1],["Rewind",90,2],["Fan",180,3],["Split Rays",45,3]].forEach(function(a,i){
    wipe(a[0],"круг часы","Radial Wipe",function(x){return {2:a[1],4:a[2],5:(i+1)*8*x.unit*x.k};},
      i===3?function(x){flash(x,1.5);}:null);
});
[["Slats",90,120],["Shutters",0,75],["Pinstripes",42,12],["Carbon",-45,220]].forEach(function(a,i){
    wipe(a[0],"жалюзи полосы","Venetian Blinds",function(x){return {2:a[1],3:Math.max(2,a[2]*x.unit*x.k),4:i*2};});
});
[["Confetti",12,12],["Domino",120,57],["Vertical Shred",24,600],["Line Drop",520,12],["8 Bit",84,84]].forEach(function(a,i){
    wipe(a[0],"блоки растворение пиксели","Block Dissolve",function(x){return {2:Math.max(1,a[1]*x.unit),3:Math.max(1,a[2]*x.unit),4:i===1?25:0};},
        i===4?function(x){fringe(x,38);}:null);
});
[["Glass Doors",1,0,4],["Diamond Grid",3,45,8],["Solar Cells",2,0,11],["Offset Mesh",3,24,24]].forEach(function(a){
    wipe(a[0],"сетка плитка","Grid Wipe",{3:a[2],5:a[3],6:a[1]});
});
[["Amber Portal",2,"ffbf41",0],["Beam Door",1,"e1faff",90],["Pink Prism",3,"ff337a",43],["Reactor",2,"79ffcc",120]].forEach(function(a,i){
    wipe(a[0],"свет портал","Light Wipe",function(x){return {3:125*x.k,4:a[1],5:a[3],7:rgb(a[2]),8:i===3};});
});
[["Teeth",1,0],["Robot",2,90],["Steps",3,45],["Wave Edge",4,130]].forEach(function(a,i){
    wipe(a[0],"волна край","Serrated Wipe",function(x){return {3:a[2],4:25+i*11,5:Math.max(5,130*x.unit*x.k),6:a[1]};});
});
[["Deck Flip",1,5,2,1],["Fold Map",3,3,1,5],["Shuffle",9,12,3,3],["Split Board",8,1,1,4]].forEach(function(a,i){
    wipe(a[0],"3d карты плитки","Card Wipe",{7:a[1],8:a[2],10:a[3],12:a[4],15:i===2?72:0});
});
wipe("Ribbon Twist","3d лента","Twist Wipe",{6:39});
wipe("Aperture","круг диафрагма","Radial Scale Wipe",{3:false},function(x){lens(x,34,.5,.5);});
wipe("Soft Glass","стекло","Glass Wipe",{6:29,7:54},function(x){blur(x,9);});
wipe("Wire Sweep","линии","Line Sweep",{2:58,3:38,4:60});


// Motion. Channels use offsets relative to the user's unanimated value.
// Validate the whole selection before inserting any transform keys.
var channels={x:"position",y:"position",z:"position",s:"scale",sx:"scale",sy:"scale",r:"rotation",o:"opacity",rx:"xRotation",ry:"yRotation"};
function transform(l,n){return l.transform[n==="rotation"&&l.threeDLayer?"zRotation":n];}
function motion(x,recipe,exit,spatial) {
    var names=[];
    Object.keys(recipe).forEach(function(k){var n=channels[k];if(n&&names.indexOf(n)<0)names.push(n);});
    var targets=x.layers.map(function(l){
        var s=usable(x,span(x,l,exit));
        names.forEach(function(n){
            if((n==="xRotation"||n==="yRotation")&&!l.threeDLayer)return;
            var p=transform(l,n);
            check(p && !p.dimensionsSeparated,"Join position dimensions");
            check(!p.expressionEnabled,"Channel has an expression");
            if(p.numKeys)check(p.keyTime(p.numKeys)<s.a-x.frame*.25 || p.keyTime(1)>s.b+x.frame*.25,
                "Keyframes here · move playhead");
        });
        return {l:l,s:s};
    });
    targets.forEach(function(z){
        var l=z.l,s=z.s;
        if(spatial&&!l.threeDLayer)l.threeDLayer=true;
        names.forEach(function(n){
            var p=transform(l,n),base=p.valueAtTime(exit?s.a:s.b,true),marks=recipe.t||[0,.26,.53,.77,1],points=[];
            marks.forEach(function(t,i){
                function delta(k){return recipe[k]?recipe[k][i]*x.k:0;}
                var v=base;
                if(n==="scale")v=[base[0]*Math.max(.002,1+(delta("s")+delta("sx"))/100),
                    base[1]*Math.max(.002,1+(delta("s")+delta("sy"))/100),base[2]];
                if(n==="position")v=[base[0]+x.w*delta("x")/100,base[1]+x.h*delta("y")/100,base[2]+x.unit*delta("z")];
                if(n==="opacity")v=base*recipe.o[i]/100;
                if(n==="rotation")v=base+delta("r");
                if(n==="xRotation")v=base+delta("rx");
                if(n==="yRotation")v=base+delta("ry");
                points.push(exit?1-t:t,v);
            });
            key(p,s,points);
        });
    });
}
var fade=[0,67,97,100,100], hard=[0,100,100,100,100],soft=[0,18,58,91,100];
[
 ["Pop","поп пружина beast",{s:[-80,9,-3,1,0],o:hard}],
 ["Bounce","прыжок отскок",{y:[22,-5,2,-.6,0],sx:[-15,8,-2,1,0],sy:[22,-9,3,-1,0],o:hard}],
 ["Rise","подъём снизу вверх",{y:[19,8,2,.3,0],o:fade}],
 ["Drop","падение сверху вниз",{y:[-28,-11,1.6,-.4,0],o:fade}],
 ["Glide Left","влево справа слайд",{x:[35,13,3,.4,0],o:fade}],
 ["Glide Right","вправо слева слайд",{x:[-35,-13,-3,-.4,0],o:fade}],
 ["Smash","удар приближение",{s:[145,27,-4,1,0],r:[-8,-2,1,0,0],o:hard}],
 ["Spin","вращение поворот",{r:[-175,-60,5,-1,0],s:[-72,-25,4,-2,0],o:fade}],
 ["Ribbon","лента растяжение",{sx:[-99,-35,4,-1,0],sy:[70,14,-9,2,0],o:hard}],
 ["Fold","складывание",{sy:[-99,-45,8,-1,0],o:hard}],
 ["Swing","маятник качание",{r:[38,-11,4,-1,0],x:[-14,3,-1,.3,0],o:hard}],
 ["Drift","парение полёт",{x:[-8,-4,-1.6,-.4,0],y:[6,2,.8,.1,0],s:[-12,-7,-3,-1,0],o:soft}],
 ["Rubber","резина",{sx:[48,-15,7,-3,0],sy:[-45,22,-8,3,0],o:fade}],
 ["Flicker","мерцание вспышка",{t:[0,.12,.19,.32,.44,.59,.68,1],o:[0,80,12,95,38,100,83,100]}],
 ["Fade","плавно прозрачность",{o:soft}],
 ["Soft Zoom","мягкий зум",{s:[-24,-12,-4,-.8,0],o:soft}],
 ["Sticker","стикер наклейка",{s:[-70,14,-5,2,0],r:[25,-7,2,-1,0],y:[8,0,0,0,0],o:hard}],
 ["Quick Tilt","наклон",{r:[-14,-6,-2,-.3,0],y:[10,4,1,.1,0],o:fade}]
].forEach(function(a){
    add(IN,a[0]+" In",a[1]+" вход",function(x){motion(x,a[2],false,false);});
    add(OUT,a[0]+" Out",a[1]+" выход",function(x){motion(x,a[2],true,false);});
});
[
 ["Card Turn","карточка",{ry:[86,34,-7,2,0],o:fade}],
 ["Book Open","книга поворот",{ry:[-95,-36,-8,-1,0],x:[-14,-6,-2,0,0],o:fade}],
 ["Desk Flip","наклон",{rx:[80,40,-7,1,0],y:[15,6,-2,0,0],o:fade}],
 ["Coin Spin","монета",{ry:[360,193,58,7,0],s:[-62,-18,6,-2,0],o:fade}],
 ["Z Launch","глубина полёт",{z:[1500,620,158,18,0],o:fade}],
 ["Fly Through","камера пролёт",{z:[-540,-235,-52,-7,0],r:[11,4,1,0,0],o:fade}],
 ["Iso Float","изометрия",{ry:[-42,-24,-9,-2,0],rx:[35,19,8,2,0],z:[450,212,60,8,0],o:soft}],
 ["Carousel","карусель",{x:[35,14,3,-1,0],ry:[72,28,9,-3,0],z:[600,160,20,-30,0],o:fade}],
 ["Tilt Away","удаление",{rx:[-76,-27,-9,-1,0],z:[800,250,80,13,0],o:fade},true],
 ["Fold Away","уход сбоку",{ry:[72,29,8,2,0],x:[-23,-11,-3,-.4,0],o:fade},true]
].forEach(function(a){add(D3,a[0],a[1]+(a[3]?" выход":" вход"),function(x){motion(x,a[2],a[3],true);});});

// Periodic offsets leave existing keys driving the value. No per-frame baking.
[
 ["Float","парение вверх","position","[0,22*S,0]"],
 ["Orbit","орбита круг","position","[24*(C-1),24*S,0]"],
 ["Figure Eight","восьмёрка","position","[35*S,14*D,0]"],
 ["Handheld","камера тряска","position","[5*S+3*Math.sin(t*5),3*D-2*Math.sin(t*7),0]"],
 ["Sway","качание маятник","rotation","4*S"],
 ["Pendulum","колебание","rotation","7*S+1.5*D"],
 ["Slow Spin","вращение","rotation","25*S"],
 ["Breath","дыхание пульс","scale","[3*S,3*S,0]"],
 ["Heartbeat","сердце пульс","scale","[7*B,7*B,0]"],
 ["Jelly","желе","scale","[5*S,-5*S,0]"],
 ["Blink","мигание","opacity","-42*(1-C)"],
 ["Candle","мерцание","opacity","-14+8*S+4*Math.sin(t*7)+2*Math.sin(t*11)"]
].forEach(function(a){
    add(ID,a[0],a[1]+" цикл loop",function(x){
        var targets=x.layers.map(function(l){
            var p=transform(l,a[2]);check(!p.expressionEnabled,"Expression already present");
            check(!p.dimensionsSeparated,"Join position dimensions");
            return {p:p,start:usable(x,span(x,l)).a};
        });
        targets.forEach(function(t){
            var m=x.k*(a[2]==="position"?x.unit:1);
            t.p.expression="// Pickle Composer · "+a[0]+"\nvar t=Math.max(0,time-"+t.start+")*6.283185307/"+x.d+
            ";var S=Math.sin(t),C=Math.cos(t),D=Math.sin(2*t),B=Math.pow(Math.max(0,S),8)+0.6*Math.pow(Math.max(0,-S),18);\n"+
            "time<"+t.start+" ? value : value + ("+a[3]+") * "+m+";";
        });
    });
});

// Typography. TextDocument changes are separate from range animators.
function source(l){return path(l,"ADBE Text Properties/ADBE Text Document");}
function typeDoc(x,txt,font,size,fill){
    var d=new TextDocument(txt);
    d.font=font;d.fontSize=size*x.unit;d.fillColor=rgb(fill);d.justification=ParagraphJustification.CENTER_JUSTIFY;
    return d;
}
function centerText(l,x,px,py,maxWidth){
    var r=l.sourceRectAtTime(x.now,false);
    l.anchorPoint.setValue([r.left+r.width/2,r.top+r.height/2,0]);
    l.position.setValue(where(x,px,py));
    if(maxWidth && r.width>maxWidth){
        var v=100*maxWidth/r.width;l.scale.setValue([v,v,100]);
    }
}
function shade(l,x,off,softness,opacity){
    effect(l,"Drop Shadow",{2:opacity,3:152,4:off*x.unit,5:softness*x.unit});
}
[
 // name, search, font, size, fill, outline, width, tracking, treatment
 ["Challenge","beast заголовок белый","Arial Black",142,white,"0b0d17",13,-32,"shadow"],
 ["Cash Prize","цена деньги приз зелёный beast","Arial Black",154,"65ff79","032d1b",14,-44,"shadow"],
 ["Golden Score","счёт золото цифры","Arial Black",148,"ffdd42","28190b",12,-35,"bevel"],
 ["Cyan Caption","субтитры голубой beast","Arial",83,"28dfff",ink,7,-19,"bold"],
 ["Pink Caption","субтитры розовый beast","Arial",83,"ff5384",ink,7,-19,"bold"],
 ["White Caption","субтитры белый","Arial",82,white,ink,6,-10,"bold"],
 ["Warning","опасность красный","Impact",155,"ff3644","290b12",9,6,"shadow"],
 ["Race Italic","спорт гонка","Arial Black",134,white,ink,8,-58,"speed"],
 ["Studio","минимализм техника mkbhd","Arial",97,"f9f9f9",ink,0,-40,"bold"],
 ["Editorial","журнал заголовок","Georgia",128,"fff3df",ink,0,-42,"italic"],
 ["Cinema","кино титры","Times New Roman",90,"faf3e5",ink,0,205,"caps"],
 ["Archive","архив плёнка дата","Courier New",76,"f5e5bf",ink,0,48,"plain"],
 ["Terminal","код моно","Consolas",80,"7affe0",ink,0,35,"glow"],
 ["Neon Outline","неон контур","Arial Black",127,"03f4ff","03f4ff",4,-12,"tube"],
 ["Hollow","контур прозрачный","Arial Black",149,white,white,4,-26,"outline"],
 ["Candy","стикер конфета","Arial Black",129,"ff5c97",white,14,-40,"shadow"],
 ["Manga","манга комикс","Impact",148,white,ink,10,12,"speed"],
 ["Violet Metal","металл","Arial Black",113,"c5b8ff","352059",5,-10,"bevel"],
 ["Ink","чёрный черный локация","Arial Black",117,"101114",white,3,-38,"plain"],
 ["Quiet Label","подпись минимализм","Arial",54,"d8dae1",ink,0,105,"caps"]
].forEach(function(a){
    add(TY,a[0],"текст стиль text "+a[1],function(x){
        var fresh=!!x.txt.trim()||!x.layers.length,ls=x.layers;
        if(fresh){
            var s=usable(x,span(x,null));
            var l=timed(x.c.layers.addText(x.txt.trim()||"TITLE"),segment(s.a,Math.min(x.c.duration,s.a+Math.max(x.d,3))),a[0]);
            x.created.push(l);ls=[l];
        }
        ls.forEach(function(l){check(l instanceof TextLayer,"Select text or type a title");check(!source(l).isTimeVarying,"Source text has keyframes");});
        ls.forEach(function(l){
            var p=source(l),d=p.value,z=a[8];
            d.font=a[2];d.fontStyle=z==="bold"?"Bold":"Regular";d.fauxBold=z==="bold";
            d.fontSize=Math.max(2,a[3]*x.unit*x.k);d.fillColor=rgb(a[4]);d.strokeColor=rgb(a[5]);
            d.applyFill=z!=="outline"&&z!=="tube";d.applyStroke=a[6]>0;d.strokeWidth=a[6]*x.unit*x.k;d.strokeOverFill=!d.applyFill;
            d.tracking=a[7];d.fauxItalic=z==="speed"||z==="italic";d.allCaps=z==="caps"||z==="speed";
            if(fresh)d.justification=ParagraphJustification.CENTER_JUSTIFY;
            p.setValue(d);
            if(fresh)centerText(l,x,.5,a[0].indexOf("Caption")>=0?.8:.5,x.w*.88);
            if(z==="shadow"||z==="speed"||z==="bold"||z==="bevel")shade(l,x,9,10,71);
            if(z==="bevel")effect(l,"Bevel Alpha",{1:4*x.unit,4:.75});
            if(z==="tube"||z==="glow")effect(l,"Glow",{2:23,3:28*x.unit,4:1.8});
        });
    },"Title");
});
[
 ["Typewriter","машинка печать",{Opacity:0},1,0],
 ["Word Pop","слова поп beast",{Opacity:0,"Scale 3D":[18,18,100]},3,0],
 ["Word Rise","слова снизу",{Opacity:0,"Position 3D":[0,92,0]},3,84],
 ["Line Lift","строки",{Opacity:0,"Position 3D":[0,110,0]},4,95],
 ["Letters Up","буквы вверх",{Opacity:0,"Position 3D":[0,84,0]},1,95],
 ["Drop Caps","буквы вниз",{Opacity:0,"Position 3D":[0,-92,0],Rotation:-16},1,87],
 ["Scatter","буквы разброс",{Opacity:0,Rotation:58,"Position 3D":[44,-86,0]},1,65,true],
 ["Shuffle","буквы случайно",{Opacity:0,"Scale 3D":[160,160,100]},1,0,true],
 ["Focus Letters","резкость размытие",{Opacity:0,Blur:[38,38]},1,96],
 ["Soft Words","слова фокус",{Opacity:0,Blur:[34,18],"Position 3D":[-46,0,0]},3,96],
 ["Tracking","разрядка",{Opacity:0,"Tracking Amount":56},1,98],
 ["Stretch Type","растяжение",{Opacity:0,"Scale 3D":[8,170,100]},1,88],
 ["Gold Highlight","выделение золото",{"Fill Color":[1,.78,.05]},3,0,false,true],
 ["Karaoke","караоке слова",{"Fill Color":[.17,1,.55],"Scale 3D":[110,110,100]},3,0,false,true],
 ["Erase","стирание выход",{Opacity:0},1,0,false,true],
 ["Word Exit","слова выход",{Opacity:0,"Position 3D":[0,-50,0],Blur:[18,18]},3,88,false,true]
].forEach(function(a){
    add(TA,a[0],"text текст "+a[1],function(x){
        x.layers.forEach(function(l){check(l instanceof TextLayer,"Select a text layer");usable(x,span(x,l));});
        x.layers.forEach(function(l){
            var g=path(l,"ADBE Text Properties/ADBE Text Animators").addProperty("ADBE Text Animator");
            g.name="PC · "+a[0];
            var r=g.property(1).addProperty("ADBE Text Selector");
            set(r,{"4/2":a[3],"4/6":a[4],"4/9":!!a[5]});
            Object.keys(a[2]).forEach(function(n){
                var v=a[2][n],m=x.k*x.unit;
                if(n==="Blur"||n==="Position 3D"||n==="Tracking Amount")v=typeof v==="number"?v*m:v.map(function(q){return q*m;});
                if(n==="Scale 3D")v=blend([100,100,100],v,x.k);
                g.property(2).addProperty("ADBE Text "+n).setValue(v);
            });
            var s=span(x,l);
            if(a[6])key(r.property(2),s,[0,0,1,100]);else key(r.property(1),s,[0,0,1,100]);
        });
    });
});

// Layer effects and color recipes. Every grade is adjustable in Color Grading.
function each(cat,name,words,fn,animated){
    add(cat,name,words,function(x){
        x.layers.forEach(function(l){check(l.effectsActive,"Enable layer FX first");if(animated)usable(x,span(x,l));});
        x.layers.forEach(function(l){fn(x,l,span(x,l));});
    });
}
[
 // name, look, mix, temp, tint, exposure, contrast, highlights, shadows, saturation, fade, vibrance, vignette
 ["Studio Pop",1,0,3,1,.15,22,-23,13,111,0,18,-.45],
 ["Game Show",6,27,6,3,.18,28,-26,15,118,0,22,-.75],
 ["Desert Chase",3,57,19,6,.05,32,-30,-7,107,3,12,-1.2],
 ["Golden Hour",3,63,26,8,.18,12,-35,16,102,6,13,-.65],
 ["Teal Orange",6,72,4,2,.02,20,-14,9,98,0,6,-.7],
 ["Night Run",4,76,-24,-8,-.46,31,-17,-9,83,1,15,-1.5],
 ["Soft Portrait",3,21,7,4,.28,-10,-34,27,96,4,9,-.33],
 ["Copper Sand",3,43,31,10,-.1,18,-8,9,86,5,-7,-.78],
 ["Glacier",4,43,-22,-5,.17,15,-28,19,91,1,7,-.56],
 ["Electric City",6,52,-12,22,-.17,38,-15,7,123,0,18,-1.45],
 ["Ink Black",8,100,0,0,-.07,48,-10,-16,0,0,0,-1.1],
 ["Silver Print",8,94,0,0,.2,12,-36,23,5,10,0,-.65],
 ["Faded 70s",7,64,14,9,.05,9,-40,25,82,16,5,-1],
 ["Bleach Action",5,69,-8,-3,-.04,26,-12,2,82,2,-11,-.84],
 ["Jade Forest",6,30,-5,-25,-.14,20,-29,13,94,4,14,-.95],
 ["Saffron",3,34,23,15,.1,13,-17,19,113,6,9,-.6],
 ["Rose Quartz",7,32,11,19,.26,-4,-18,19,106,7,5,-.32],
 ["Arctic Steel",5,47,-15,-9,-.24,29,-19,8,76,0,5,-1],
 ["Twilight",4,30,-14,21,-.32,9,-15,22,95,8,10,-1.24],
 ["Cool Product",1,0,-6,2,.08,19,-38,11,95,0,8,-.27],
 ["Clean Paper",1,0,1,0,.29,-2,-22,16,91,2,-2,0],
 ["Documentary",7,15,4,-5,.04,15,-31,8,91,4,3,-.61],
 ["Rust Film",5,30,18,9,-.19,19,-38,-9,79,6,12,-.8],
 ["Blue Hour",4,59,-17,6,-.12,10,-26,16,112,3,2,-.67],
 ["Flashback",7,71,12,1,.31,-12,-27,23,64,13,0,-1.31],
 ["Pastel Coast",6,29,8,12,.24,-13,-30,32,101,9,6,-.45],
 ["Toxic Green",4,28,-9,-45,-.25,29,-20,6,89,4,9,-1.65],
 ["Western",3,58,28,-8,-.17,25,-18,0,83,8,12,-1.4],
 ["After Dark",5,37,-25,8,-.64,21,-8,6,69,3,6,-1.35],
 ["Fruit Punch",1,0,9,7,.2,16,-15,19,120,1,22,-.42]
].forEach(function(a,i){
    each(GR,a[0],"cinema film look кино цветокоррекция "+(i===1?"beast шоу":i===19?"mkbhd техника":""),function(x,l){
        var k=x.k;
        effect(l,"Color Grading",{"2/3/1":a[3]*k,"2/3/2":a[4]*k,"2/4/1":a[5]*k,
            "2/4/2":a[6]*k,"2/4/3":a[7]*k,"2/4/4":a[8]*k,"2/5":Math.max(0,100+(a[9]-100)*k),
            "3/1":a[1],"3/3":a[2]*k,"3/4/1":a[10]*k,"3/4/3":a[11]*k,"7/1":a[12]*k,"7/4":73});
    });
});
[
 ["Cyberpunk","120f31","cc2685","57fafa"],["Infrared","190130","e93628","ffff98"],
 ["Cyanotype","071a32","247297","daf7ff"],["Acid Print","181819","68674d","d3fb28"],
 ["Sunset Tape","190d42","ff5471","ffdf7c"],["Indigo","0b0524","4c31ac","ffdcef"],
 ["Tobacco","211412","9b5738","f3dfb5"],["Ice Mint","081927","299580","e7ffff"],
 ["Blood Moon","170709","931232","ffbb96"],["Graphite","0a0b0d","57595c","faf9f5"]
].forEach(function(a){each(GR,a[0],"tritone duotone три цвета постер",function(x,l){
    effect(l,"Tritone",{1:rgb(a[3]),2:rgb(a[2]),3:rgb(a[1]),4:Math.max(0,100-86*x.k)});
});});
[
 ["Soft Bloom",68,42,.68],["Bright Halation",55,78,1.3,"ff935f"],["Night Glow",29,65,1.8,"5c84ff"],
 ["Neon Pink",24,25,2.2,"ff2c86"],["Mint Aura",35,80,1.3,"57ffcd"],["Golden Edge",18,19,2.1,"ffc738"],
 ["Ice Halo",54,49,1.3,"9defff"],["Lavender Mist",17,124,.75,"bb76ff"],["Hard Shine",81,12,2.8],
 ["White Outline",14,12,1.8,white,1],["Red Alarm",32,26,2.3,"ff241a",1],["Electric Edge",17,15,2,"18bfff",1]
].forEach(function(a){each(LIGHT,a[0],"glow bloom свечение ореол",function(x,l){
    effect(l,"Glow",{1:a[5]||2,2:a[1],3:a[2]*x.unit,4:a[3]*x.k,7:a[4]?2:1,13:rgb(a[4]||white),14:rgb(a[4]||white)});
});});
[
 ["Metal Sweep",white,-28,59,108],["Gold Sweep","ffd882",38,118,102],["Laser Stripe","ff174d",0,15,225],
 ["Sky Beam","64ddff",-45,290,55],["Hologram","66ffd2",28,170,78],["Foil Flash","ffe2f9",-15,24,175]
].forEach(function(a,i){
    each(LIGHT,a[0],"shine glint блик скольжение",function(x,l,s){
        var f=effect(l,"Light Sweep",{2:a[2],4:a[3]*x.unit,5:a[4]*x.k,6:70*x.k,8:rgb(a[1])});
        var w=l.width||x.w,h=l.height||x.h;
        var left=l.width?0:-w/2,cy=l.height?h*.5:0;
        ease(f.property(1),s,[left-w*.3,cy],[left+w*1.3,cy]);
        pulse(f.property(5),s,a[4]*x.k);pulse(f.property(6),s,72*x.k);
    },true);
});
[
 ["Sun Kiss","ffde9a",.1,.14,.83,.44,0,1],["Sci-Fi Flare","61b4ff",.13,.5,.9,.5,0,2],
 ["Hot Pink Flare","ff4596",.2,.9,.76,.18,35,3],["Star Flare",white,.5,.5,.5,.5,45,1],
 ["Amber Streak","ff9935",0,.63,1,.66,-9,2],["Dawn","ffcfaa",.56,.91,.54,.18,25,3]
].forEach(function(a){each(LIGHT,a[0],"flare блик вспышка линза",function(x,l,s){
    var w=l.width||x.w,h=l.height||x.h;
    var f=effect(l,"Lens Flare",{3:a[7],5:a[6],6:186,7:rgb(a[1]),8:rgb(a[1])});
    ease(f.property(1),s,[w*a[2],h*a[3]],[w*a[4],h*a[5]]);pulse(f.property(2),s,145*x.k);
},true);});
[
 ["Crisp Detail","Unsharp Mask",{2:1.4,3:4},1,74],["Micro Contrast","Unsharp Mask",{2:19,3:7},1,32],
 ["Skin Softener","Bilateral Blur",{2:16},1,9],["Privacy Blur","Gaussian Blur",{3:true},1,70],
 ["Tilt Blur","Directional Blur",{1:40},2,47],["Motion Smear","Directional Blur",{1:90},2,109],
 ["Blue Ghost","Channel Blur",{1:2,5:true,6:2},3,45],["Red Fringe","Channel Blur",{3:1,5:true},1,27],
 ["RGB Drift","VR Chromatic Aberrations",{8:-32},6,31],["Old Glass","Optics Compensation",{},1,66],
 ["Frost","Turbulent Displace",{3:6,5:2},2,32],["Liquid Wave","Wave Warp",{3:180,6:2},2,20],
 ["Tape Error","VR Digital Glitch",{8:19,19:68},6,34],["Broken Pixel","VR Digital Glitch",{8:4,16:80},6,83],
 ["Night Grain","Noise",{2:false},1,9],["Color Static","Noise",{2:true},1,21],["Film Grain","Noise",{2:false},1,3.8],
 ["Comic Print","Cartoon",{"4/1":5,"5/2":2},2,7],["Line Art","Find Edges",{1:false},2,9],
 ["Negative","Invert",{},2,12],["Hard Vignette","Vignette",{2:81},1,64],
 ["Paper Edges","Roughen Edges",{6:29},3,12],["Ink Edges","Roughen Edges",{1:8,2:rgb(ink),6:15},3,18],
 ["Metal Press","Emboss",{1:120,3:160},2,2.3],["Foil Relief","Color Emboss",{3:205,4:30},2,3],
 ["Beveled Logo","Bevel Alpha",{2:60,4:.83},1,6],["Hex Glass","Hexagonal Tiles",{1:2,5:30},2,64],
 ["Mosaic Faces","Mosaic",{2:22,3:true},1,32],["Retro 8-bit","Posterize",{},1,6],
 ["Cool Shadow","Drop Shadow",{1:rgb("152655"),2:73,4:24},5,38],["Sticker Shadow","Drop Shadow",{2:95,3:152,5:3},4,13],
 ["Twin Mirror","Mirror",{},2,180],["Split Diagonal","Mirror",{},2,47],
 ["Center Bend","Bulge",{1:390,2:390,7:true},4,1.35],["Vortex Warp","Twirl",{2:75},1,148],
 ["Analog Scan","Wave Warp",{1:2,3:12,4:180,6:2},2,5],["Pixel Scatter","Pixel Scatter",{2:.2},1,37],
 ["Studio Spotlight","Surface Spotlight",{4:35,5:70},7,160],["Radiant Sun","Light Rays",{3:149},1,159],
 ["Star Trail","Radial Light Burst",{3:75,4:2},2,94],["Mirror Tiles","Motion Tile",{3:40,6:true},2,40]
].forEach(function(a){each(FX,a[0],a[1]+" эффект",function(x,l){
    var f=effect(l,a[1],a[2]);path(f,a[3]).setValue(a[4]*x.k);
});});
[
 ["Globe Spin","Sphere Wrap",4,360,{3:-17,12:36,14:32}],
 ["Planet Drift","Sphere Wrap",4,-89,{3:28,9:rgb("86cfff"),12:18,14:58}],
 ["Chrome Orb","Sphere Wrap",5,210,{8:130,14:90,16:88}],
 ["Rotating Can","Cylinder Wrap",6,360,{5:9,14:35}],
 ["Rolling Drum","Cylinder Wrap",6,-180,{7:90,14:55}],
 ["Holographic Band","Cylinder Wrap",6,160,{7:24,11:rgb("ae9bff"),16:65}]
].forEach(function(a){each(D3,a[0],"wrap sphere cylinder сфера цилиндр",function(x,l,s){
    var f=effect(l,a[1],a[4]);f.property(1).setValue(x.h*.32*x.k);ease(f.property(a[2]),s,0,a[3]);
},true);});


// Vector overlays. Local coordinates use a 1080-unit short side.
function overlay(name,tags,build,label){
    add(OVL,name,"overlay вставка "+tags,function(x){
        x.s=usable(x,span(x,null));x.u=x.unit*x.k;
        build(x);
    },label);
}
function shape(x,px,py,name){
    var l=timed(x.c.layers.addShape(),x.s,name||x.name);
    l.position.setValue(where(x,px,py));x.created.push(l);return l;
}
function vector(l){
    // Shape stacks paint in reverse order. Place the newest detail on top.
    var root=l.property("ADBE Root Vectors Group");
    var child=root.addProperty("ADBE Vector Group");
    if(root.numProperties>1)child.moveTo(1);
    return root.property(1).property("ADBE Vectors Group");
}
function paint(g,fill,line,width){
    if(fill)set(g.addProperty("ADBE Vector Graphic - Fill"),{4:rgb(fill)});
    if(line)set(g.addProperty("ADBE Vector Graphic - Stroke"),{3:rgb(line),5:width,6:2,7:2});
    return g;
}
function box(l,x,w,h,r,color,dx,dy,line,sw){
    var g=vector(l),u=x.u;
    set(g.addProperty("ADBE Vector Shape - Rect"),{2:[w*u,h*u],3:[(dx||0)*u,(dy||0)*u],4:r*u});
    return paint(g,color,line,(sw||0)*u);
}
function circle(l,x,r,color,dx,dy,line,sw){
    var g=vector(l),u=x.u;
    set(g.addProperty("ADBE Vector Shape - Ellipse"),{2:[2*r*u,2*r*u],3:[(dx||0)*u,(dy||0)*u]});
    return paint(g,color,line,(sw||0)*u);
}
function draw(l,x,coords,line,width,fill){
    var g=vector(l),sh=new Shape();
    sh.vertices=coords.map(function(a){return [a[0]*x.u,a[1]*x.u];});
    sh.closed=!!fill;g.addProperty("ADBE Vector Shape - Group").property(2).setValue(sh);
    return paint(g,fill,line,width*x.u);
}
function trace(g,x,start,end){
    var t=g.addProperty("ADBE Vector Filter - Trim");
    key(t.property(2),x.s,[start,0,end,100]);
}
function pop(l,x,small){
    var v=l.scale.value;
    function at(f){return [v[0]*f,v[1]*f,v[2]];}
    key(l.scale,x.s,[0,at(small?.84:.24),.16,at(1.09),.25,at(.98),.36,v,.89,v,1,at(.87)]);
    key(l.opacity,x.s,[0,0,.09,100,.88,100,1,0]);
}
function label(x,text,px,py,size,color,font,width){
    var d=typeDoc(x,text,font||"Arial Black",size*x.k,color);
    d.tracking=-22;
    var l=timed(x.c.layers.addText(d),x.s,x.name+" · Text");
    centerText(l,x,px,py,width||x.w*.86);x.created.push(l);return l;
}
var good="19da7d",bad="ff334c",gold="ffd645";
[
 ["Verified","check tick correct галочка верно",good,0],
 ["Fail","cross wrong крест ошибка",bad,1],
 ["Check Draw","check галочка",null,0],
 ["Red Strike","cross крест",null,1],
 ["Play Button","video play кнопка","fc2442",2],
 ["Pause Badge","pause пауза",ink,3],
 ["Plus One","plus плюс","1485ff",4],
 ["Minus One","minus минус",bad,5],
 ["Info Dot","info инфо","3b7aff",6],
 ["Attention","warning внимание",gold,7],
 ["Target Lock","hit маркер",null,8],
 ["Star Token","звезда победа",gold,9]
].forEach(function(a){
    overlay(a[0],a[1],function(x){
        var l=shape(x,.5,.5),i=a[3];
        if(a[2]){
            circle(l,x,113,ink,0,8);circle(l,x,109,a[2],0,0,white,7);
            circle(l,x,92,null,0,0,white,2);
        }
        if(i===0)trace(draw(l,x,[[-51,1],[-14,38],[58,-39]],a[2]?white:good,23),x,.09,.42);
        if(i===1)[-1,1].forEach(function(j){trace(draw(l,x,[[-41,41*j],[41,-41*j]],a[2]?white:bad,22),x,j===1?.24:.09,j===1?.43:.24);});
        if(i===2)draw(l,x,[[-24,-48],[54,0],[-24,48]],white,10,white);
        if(i===3)[-1,1].forEach(function(j){box(l,x,22,87,6,white,24*j,0);});
        if(i===4||i===5)box(l,x,96,21,9,white,0,0);
        if(i===4)box(l,x,21,96,9,white,0,0);
        if(i===6||i===7){var col=i===6?white:ink;box(l,x,21,65,8,col,0,i===6?13:-13);circle(l,x,12,col,0,i===6?-42:42);}
        if(i===8){
            circle(l,x,66,null,0,0,white,7);circle(l,x,8,bad);
            [-1,1].forEach(function(j){draw(l,x,[[j*41,0],[j*91,0]],white,8);draw(l,x,[[0,j*41],[0,j*91]],white,8);});
        }
        if(i===9){var v=[];for(var j=0;j<10;j++){var t=j*Math.PI/5,r=j%2?32:62;v.push([Math.sin(t)*r,-Math.cos(t)*r]);}draw(l,x,v,ink,6,white);}
        shade(l,x,8,16,45);pop(l,x);
    });
});
[
 ["Pointer",bad,0],["Back Arrow",white,180],["Look Down",gold,90],["Look Up",good,-90],
 ["Diagonal Cue","07e2ff",-32],["Double Chevron",white,0],["Marker Swipe",gold,0],["Strike Through",bad,-8]
].forEach(function(a,i){
    overlay(a[0],"arrow highlight стрелка указатель линия",function(x){
        var l=shape(x,.5,.5);l.rotation.setValue(a[2]);
        if(i!==5)trace(draw(l,x,i<5?[[-124,0],[98,0]]:[[-235,7],[-105,-3],[99,-6],[220,-1]],a[1],i===6?39:22),x,0,.37);
        if(i<6)trace(draw(l,x,[[41,-61],[107,0],[41,61]],a[1],22),x,.22,.49);
        if(i===5)trace(draw(l,x,[[-54,-61],[12,0],[-54,61]],a[1],22),x,.02,.25);
        shade(l,x,6,10,55);pop(l,x,true);
    });
});
[
 ["Location Pin","location локация карта beast","ITALY",white,ink,bad],
 ["Prize Tag","money приз цена beast","$10,000",good,ink,white],
 ["Time Limit","time время таймер","00:30",bad,white,white],
 ["Team Blue","синий синие команда","TEAM BLUE","1965fc",white,white],
 ["Team Red","красный красные команда","TEAM RED","e61f43",white,white],
 ["Live Badge","live эфир","LIVE",ink,white,bad],
 ["Level Up","level уровень","LEVEL UP",gold,ink,ink],
 ["Round Tag","раунд этап","ROUND 1",ink,white,gold],
 ["Winner","победа победитель","WINNER",gold,ink,white],
 ["Eliminated","проигрыш выбыл","OUT",bad,white,ink],
 ["Chapter","глава титр mkbhd","01   INTRO",ink,white,"fb2038"],
 ["Notification","уведомление","NEW MESSAGE",white,ink,"268bff"]
].forEach(function(a,i){
    overlay(a[0],a[1]+" badge плашка",function(x){
        var px=.5,py=i===0||i===10?.78:.5;
        var l=shape(x,px,py),w=Math.min(x.w*.89/x.u,Math.max(308,(x.txt.trim()||a[2]).length*49+169));
        // Accent and text share the same entrance envelope.
        box(l,x,w,125,i===10?4:27,ink,0,7);
        box(l,x,w,119,i===10?4:27,a[3],0,0,ink,5);
        var dx=-w/2+64;
        if(i===0){
            draw(l,x,[[dx-32,-10],[dx+32,-10],[dx,48]],a[5],5,a[5]);
            circle(l,x,34,a[5],dx,-14);circle(l,x,13,white,dx,-14);
        }else if(i===10)box(l,x,12,78,2,a[5],dx,0);
        else {circle(l,x,19,a[5],dx,0);circle(l,x,27,null,dx,0,a[5],3);}
        shade(l,x,8,18,38);pop(l,x,true);
        var t=label(x,x.txt.trim()||a[2],px+39*x.u/x.w,py,63,a[4],"Arial Black",(w-150)*x.u);
        pop(t,x,true);
    },"Label");
});
[
 ["Health Bar",good,1],["Deadline",bad,0],["XP Meter","3b92ff",.72],["Funding",gold,.9]
].forEach(function(a){
    overlay(a[0],"bar progress timer полоска прогресс шкала время",function(x){
        var l=shape(x,.5,.82),w=Math.min(790,x.w*.85/x.u);
        box(l,x,w+40,65,32,ink,0,0,white,4);
        draw(l,x,[[-w/2,0],[w/2,0]],"33343a",34);
        var t=draw(l,x,[[-w/2,0],[w/2,0]],a[1],34).addProperty("ADBE Vector Filter - Trim");
        key(t.property(2),x.s,[0,a[2]?0:100,1,a[2]*100]);shade(l,x,6,13,45);
    });
});
[
 ["Cash Counter",0,10000,"$",good],["Countdown",10,0,"",bad],["Percent",0,100,"",gold],
 ["Scoreboard",0,50,"+",white],["Remaining",100,0,"",white]
].forEach(function(a,i){
    overlay(a[0],"numbers money countdown цифры деньги отсчет счётчик счетчик таймер beast",function(x){
        var max=x.txt.trim()?Number(x.txt):Math.max(a[1],a[2]);
            check(isFinite(max)&&max>=1&&max<=99999999,"Enter a number up to 99999999");
        max=Math.round(max);
        var l=label(x,a[3]+max+(i===2?"%":""),.5,.5,133,a[4]);
        var p=source(l),d=p.value;
        d.strokeColor=rgb(ink);d.strokeWidth=10*x.unit;d.applyStroke=true;d.strokeOverFill=false;
        var n=Math.max(1,Math.min(28,max,Math.floor((x.s.b-x.s.a)/x.frame)-1));
        for(var j=0;j<=n;j++){
            var q=j/n,v=Math.round(max*(a[1]?1-q:q));
            d.text=a[3]+String(v).replace(/\B(?=(\d{3})+(?!\d))/g,",")+(i===2?"%":"");
            p.setValueAtTime(x.s.a+q*(x.s.b-x.s.a-x.frame),d);
        }
        shade(l,x,7,16,70);
    },"Max");
});
[
 ["Ring Pulse",white,1],["Shockwave","50afff",3],["Reward Burst",gold,2],["Comic Impact",bad,4],["Spark Rays",white,5]
].forEach(function(a,i){
    overlay(a[0],"ring shockwave круг удар лучи",function(x){
        var l=shape(x,.5,.5);
        if(i<3)circle(l,x,139,null,0,0,a[1],9);
        if(i===1)circle(l,x,115,null,0,0,white,3);
        if(i>=2)for(var j=0;j<14;j++){
            var t=j*Math.PI/7,r=j%2?176:220;
            draw(l,x,[[Math.cos(t)*110,Math.sin(t)*110],[Math.cos(t)*r,Math.sin(t)*r]],a[1],i===3?18:6);
        }
        key(l.scale,x.s,[0,[14,14,100],.38,[117,117,100],1,[172,172,100]]);
        key(l.opacity,x.s,[0,0,.09,100,.35,83,1,0]);
        if(i===1||i===4)effect(l,"Glow",{2:24,3:21*x.unit,4:1.7});
    });
});
function plate(x,mode) {
    var l=solid(x,x.s,"000000",x.name);
    l.startTime=x.s.a;l.inPoint=x.s.a;l.outPoint=x.s.b;
    l.blendingMode=mode||BlendingMode.SCREEN;x.created.push(l);return l;
}
[
 ["Ember Spray",7,1,.8,-.4,"ffb340","ff2804"],["Star Shower",3,5,2,.42,"fffb92","ff7d18"],
 ["Fireworks",1,1,3,.55,"fcf8d0","ff3e91"],["Snow Dust",4,3,.3,.05,white,"84b8ff"],
 ["Ice Shards",1,7,2.4,1.1,"a9ecff","327bfe"],["Neon Vortex",6,3,1.2,.03,"32daff","ca36ff"],
 ["Spark Jet",8,1,3,.18,white,"ff5933"],["Golden Bubble",5,4,.7,-.6,"fff8dd","ffac19"]
].forEach(function(a,i){
    overlay(a[0],"particles искры частицы огонь взрыв",function(x){
        var l=plate(x);
        effect(l,"Particle Emitter 2D",{1:3*x.k,2:1.6,"3/1":[x.w*.5,x.h*(i===0?.96:.5)],
            "4/1":a[1],"4/2":a[3],"4/4":a[4],"5/1":a[2],"5/2":.16,"5/3":.04,"5/4":68,
            "5/9":rgb(a[5]),"5/10":rgb(a[6]),6:i+17});
        effect(l,"Glow",{2:22,3:19*x.unit,4:1.4});
    });
});
[
 ["Drizzle","Rainfall",{1:1360,2:1.8,4:1780,5:102,9:52}],
 ["Storm","Rainfall",{1:4780,2:2.5,4:4940,5:1340,9:68}],
 ["First Snow","Snowfall",{1:860,2:6,5:120,7:49,12:85}],
 ["Blizzard","Snowfall",{1:4600,2:4,5:360,7:570,12:69}],
 ["Stars","Starfield",{1:5,2:85,5:1.7}],
 ["Blue Bolt","Lightning",{3:14,4:33,16:6,19:rgb("468aff")}],
 ["Red Arc","Lightning",{3:11,4:52,7:.72,16:3,19:rgb(bad)}],
 ["Timecode","Timecode",{2:2,7:42,9:false}],
 ["Camera Grid","Grid",{2:3,4:128,5:128,6:1,10:27}],
 ["Dot Matrix","Grid",{2:3,4:13,5:13,6:2,10:23}],
 ["Horizon","Beam",{3:100,4:50,5:2,6:6,9:rgb("519bff")}]
].forEach(function(a,i){
    overlay(a[0],"weather погода дождь снег молния фон сетка",function(x){
        var l=plate(x);effect(l,a[1],a[2]);l.opacity.setValue(Math.min(100,85*x.k));
        if(i===5||i===6||i===10)effect(l,"Glow",{2:14,3:26*x.unit,4:1.8});
    });
});
[
 ["Smoke","c1c9d5",2,130,-51,190],["Fog","bbcfff",1,74,-20,320],["Dust","ffce8b",1,205,-94,14],
 ["Fire Cloud","ff6b21",6,237,-79,228],["Ink Veil","8a66ff",9,180,-65,160],
 ["Solar Wind","ffda6b",7,161,-62,412]
].forEach(function(a){
    overlay(a[0],"noise дым туман пыль огонь",function(x){
        var l=plate(x),f=effect(l,"Fractal Noise",{1:a[2],4:a[3],5:a[4],"7/3":a[5],8:4});
        key(f.property(10),x.s,[0,0,1,136]);effect(l,"Tint",{2:rgb(a[1])});
        l.opacity.setValue(Math.min(100,77*x.k));
    });
});


// Additional transitions and reusable compositing tools.
[
 ["Ink Flood",0,1,24],["Graphite Fade",24,2,0],["Electric Leak",15,1,37],
 ["B&W Memory",13,3,10],["Overprint",48,4,0],["Golden Dust",36,5,48]
].forEach(function(a,i){
    wipe(a[0],"dissolve luminance яркость растворение","Gradient Wipe",{2:a[1],5:3,6:i%2===0},function(x){
        if(i===0)wobble(x,37,164);if(i===1)flash(x,-3);if(i===2)fringe(x,26);
        if(i===3)burst(x,"Tint",3,100);if(i===4)streak(x,93,86);if(i===5)shine(x,2.1,"ffaa33");
    });
});
[
 ["Blue Steel","305eff",62],["Solar Flare","ffe272",83],["Red Carpet","ff2038",39],
 ["Wave Pool","34ffb6",152],["Night Iris","845eff",225],["Silver Tunnel",white,12]
].forEach(function(a,i){
    wipe(a[0],"beam sweep луч свет wipe","Linear Wipe",function(x){return {2:a[2],3:(18+i*27)*x.unit};},function(x){
        var f=burst(x,"Light Sweep",5,188*x.k,{2:a[2],4:116*x.unit,6:0,8:rgb(a[1])});
        ease(f.property(1),x.s,[-x.w*.12,x.h*.74],[x.w*1.12,x.h*.26]);
        if(i===3)wobble(x,70,160);if(i===4)flash(x,-1.45);if(i===5)lens(x,54,.5,.5);
    });
});
[
 ["Night Vision","121a09","92ff51"],["Blueprint","063487","c9eeff"],["Candy Print","8c46ff","ffcac1"],
 ["Warning Tape","27221f","ffbb13"],["Matcha","143814","e4f1bd"],["Platinum","1e2442","eeeeff"],
 ["Lava","230818","ff371d"],["Royal","1a085c","e6bc46"]
].forEach(function(a){each(GR,a[0],"duotone graphic tint тонирование",function(x,l){
    effect(l,"Tint",{1:rgb(a[1]),2:rgb(a[2]),3:Math.min(100,96*x.k)});
});});
[
 ["Rain Glass","Water Ripples",{1:7,2:1.7,3:280},4,12],
 ["Shattered Panel","Pixel Shatter",{3:24,7:24,8:2},1,124],
 ["Small Debris","Pixel Shatter",{2:1.8,5:60,7:8,8:4},1,172],
 ["Sun Disc","Radial Light Burst",{3:56,4:3,6:true,7:rgb("ffe388")},2,164],
 ["Rose Filter","Photo Filter",{1:21,2:rgb("ff659c")},3,32],
 ["Aqua Filter","Photo Filter",{1:21,2:rgb("30ddff")},3,26],
 ["Orange Glass","Photo Filter",{1:21,2:rgb("ff9233")},3,35],
 ["Retro Stop Motion","Posterize Time",{},1,12],
 ["Step Print","Posterize Time",{},1,6],
 ["Frosted Halo","Cross Blur",{2:25,3:3,4:true},1,25],
 ["LED Glow","Channel Blur",{1:9,2:4,5:true,6:3},3,40],
 ["Classic Negative","Invert",{1:7},2,16],
 ["Monochrome Pop","Tint",{1:rgb("0b0b0d"),2:rgb(white)},3,100],
 ["Desaturate","Vibrance",{1:-15},2,-55],
 ["Action Vibrance","Vibrance",{2:6},1,33],
 ["Pop Contrast","Brightness & Contrast",{1:4},2,29],
 ["Color Pencil","Cartoon",{1:2,"5/3":54},2,12],
 ["Block Poster","Cartoon",{"4/1":3,"5/2":4},2,17],
 ["Halo Cut","Roughen Edges",{1:4,6:41},3,18],
 ["Soft Relief","Bevel Edges",{2:140,4:.8},1,.15]
].forEach(function(a){each(FX,a[0],a[1],function(x,l){
    path(effect(l,a[1],a[2]),a[3]).setValue(a[4]*x.k);
});});
[
 ["Highlight Box",white,0],["Red Frame",bad,0],["Dash Frame",gold,1],["Focus Corners",white,2],
 ["Record Frame",bad,2],["Circle Marker",bad,3],["Zoom Ring",gold,3],["Dashed Orbit","39e9fe",4]
].forEach(function(a,i){
    overlay(a[0],"rectangle frame border outline рамка выделение круг",function(x){
        var l=shape(x,.5,.5),g;
        if(a[2]===2){
            [-1,1].forEach(function(s){[-1,1].forEach(function(t){
                draw(l,x,[[s*160,t*150],[s*230,t*150],[s*230,t*80]],a[1],8);
            });});if(i===4)circle(l,x,13,bad,-185,-107);
        }else{
            g=a[2]>=3?circle(l,x,i===6?193:151,null,0,0,a[1],9):box(l,x,438,268,22,null,0,0,a[1],9);
            if(a[2]===1||a[2]===4)set(g.property(2),{"9/1":27*x.u,"9/2":16*x.u});
            trace(g,x,0,.47);
        }
        shade(l,x,3,7,55);pop(l,x,true);
    });
});

// Editable two-line challenge cards. Use "heading | detail" or just the main line.
[
 ["Grand Prize","GRAND PRIZE","$1,000,000","1cf089","061b11",.5,0],
 ["Time Left","TIME LEFT","00:15","ff354c","220913",.21,1],
 ["Final Round","FINAL ROUND","1 vs 1","ffcf36","221909",.5,2],
 ["Contestant","PLAYER  01","ALEX","31beff","061933",.76,3],
 ["Day Counter","SURVIVAL","DAY 100","e2ff45","171b0a",.22,4],
 ["Distance","DISTANCE","12.5 KM","19ebeb","0d202e",.76,5],
 ["Checkpoint","CHECKPOINT","4  /  8","ff7730","29121c",.5,6],
 ["Split Time","NEW RECORD","-0.52s","5affc4","09231b",.78,7],
 ["Risk Level","RISK LEVEL","EXTREME","ff3045","210e14",.28,8],
 ["Bonus Round","BONUS","2x POINTS","d695ff","1e1037",.50,9],
 ["Vote Result","VOTES","87% YES","4389ff","0d1333",.74,10],
 ["Spectator Count","WATCHING","2,489,610","f95682","250e1d",.22,11]
].forEach(function(a){
    overlay(a[0],"beast card challenge lower third score челлендж деньги приз карточка время",function(x){
        var parts=x.txt.split("|"),title=parts.length>1?parts.shift().trim():a[1],detail=parts.join("|").trim()||a[2];
        var px=.5,py=a[5],c=a[3],i=a[6],w=590;
        x.u=x.unit*Math.min(x.k,x.w*.88/(w*x.unit));
        var l=shape(x,px,py),u=x.u;
        box(l,x,w,212,31,ink,0,12);
        box(l,x,w,210,29,a[4],0,0,c,5);
        if(i%3===0){
            box(l,x,12,142,6,c,-260,0);box(l,x,12,142,6,c,260,0);
        }else if(i%3===1){
            for(var n=0;n<3;n++){
                draw(l,x,[[-264+n*23,65],[-234+n*23,-65]],c,9);
                draw(l,x,[[194+n*23,65],[224+n*23,-65]],c,9);
            }
        }else{
            circle(l,x,12,c,-249,0);circle(l,x,12,c,249,0);
            circle(l,x,21,null,-249,0,white,2);circle(l,x,21,null,249,0,white,2);
        }
        trace(draw(l,x,[[-187,81],[187,81]],c,5),x,.06,.87);
        shade(l,x,15,24,60);
        var titleLayer=label(x,title,px,py-53*u/x.h,37*u/(x.unit*x.k),c,"Arial Black",361*u);
        var valueLayer=label(x,detail,px,py+16*u/x.h,83*u/(x.unit*x.k),white,"Arial Black",378*u);
        [l,titleLayer,valueLayer].forEach(function(q,j){
            var pos=q.position.value;
            var off=i%2===0?[0,82*u,0]:[-139*u,0,0];
            function at(s){return [pos[0]+off[0]*s,pos[1]+off[1]*s,0];}
            key(q.position,x.s,[0,at(1),.11+j*.025,at(-.07),.22+j*.025,pos,.88,pos,1,at(-.72)]);
            key(q.opacity,x.s,[0,0,.04*j,0,.11+j*.03,100,.88,100,1,0]);
        });
    },"Label");
});
[
 ["Prize Route",[[-320,89],[-191,-40],[-75,22],[51,-94],[230,-58],[320,-126]],gold],
 ["Mountain Trail",[[-304,118],[-178,-89],[-70,4],[21,-75],[110,51],[207,-119],[307,-60]],white],
 ["Direct Flight",[[-320,70],[-236,-13],[-139,-63],[0,-86],[139,-63],[236,-13],[320,70]],"21d5ff"],
 ["Market Surge",[[-325,115],[-215,61],[-160,90],[-61,-21],[30,32],[183,-52],[251,-33],[325,-130]],good],
 ["Loss Graph",[[-325,-130],[-182,-4],[-126,-37],[0,62],[64,11],[150,77],[238,45],[325,130]],bad],
 ["Pulse Monitor",[[-325,22],[-185,22],[-138,-5],[-94,22],[-59,22],[-21,-121],[19,117],[60,-15],[94,22],[325,22]],"48ffbb"]
].forEach(function(a,i){
    overlay(a[0],"beast map graph line route tracker путь маршрут цель график карта",function(x){
        var pts=a[1],c=a[2],l=shape(x,.5,.5),first=pts[0],last=pts[pts.length-1];
        x.u=Math.min(x.u,x.w*.87/720);
        if(i===3||i===4){
            for(var n=0;n<5;n++)draw(l,x,[[-332,-144+n*72],[332,-144+n*72]],"607080",1.5);
        }
        trace(draw(l,x,pts,ink,22),x,.07,.74);
        trace(draw(l,x,pts,c,12),x,.07,.74);
        circle(l,x,15,white,first[0],first[1],ink,5);
        circle(l,x,25,c,last[0],last[1],ink,5);
        circle(l,x,9,white,last[0],last[1]);
        shade(l,x,8,17,55);
        var dot=shape(x,.5,.5,a[0]+" · Tracker"),pos=[],len=0,dist=[0];
        for(var j=1;j<pts.length;j++){
            var diff=pts[j][0]-pts[j-1][0],dy=pts[j][1]-pts[j-1][1];
            len+=Math.sqrt(diff*diff+dy*dy);dist.push(len);
        }
        pts.forEach(function(p,j){pos.push(.07+.67*dist[j]/len,[x.w*.5+p[0]*x.u,x.h*.5+p[1]*x.u,0]);});
        circle(dot,x,21,white,0,0,c,9);circle(dot,x,34,null,0,0,white,3);
        key(dot.position,x.s,pos);effect(dot,"Glow",{2:52,3:12*x.u,4:1.17});
        [l,dot].forEach(function(q){key(q.opacity,x.s,[0,0,.07,100,.89,100,1,0]);});
    });
});
[["Last Life",5,1,bad],["Capacity",10,7,good],["Rounds Won",7,4,gold],["Power Up",12,12,"30bdff"]].forEach(function(a,i){
    overlay(a[0],"progress lives bar segments полоска жизни здоровье",function(x){
        var n=a[1],u=x.u=Math.min(x.u,x.w*.89/756),w=680/n;
        var l=shape(x,.5,.76);
        box(l,x,727,89,25,ink,0,0,white,4);
        for(var j=0;j<n;j++){
            var pos=(j-(n-1)/2)*w;
            box(l,x,w-8,54,10,"343741",pos,0);
            var g=box(l,x,w-8,54,10,a[3],pos,0),p=g.property(2).property(5);
            if(i===0&&j>0)key(p,x.s,[0,100,.1+(n-j)*.14,100,.12+(n-j)*.14,0]);
            if(i!==0)key(p,x.s,[0,0,.08+j*.65/n,0,.15+j*.65/n,j<a[2]?100:0]);
        }
        shade(l,x,6,12,55);pop(l,x,true);
    });
});
// Stacked type treatments. Reuse the font and layout rules from the base styles.
[
 ["Prize Chrome","Golden Score","fff6aa","b86401",-32],
 ["Ice Caps","Challenge","ecffff","249eff",-17],
 ["Hot Ticket","Warning","ff5148","a20534",15],
 ["Grape Soda","Candy","f5cdff","811ee2",-25],
 ["Emerald Stack","Cash Prize","6bff86","008752",-36],
 ["Afterglow","Race Italic","ffe7b4","ff6800",2],
 ["Moonlit","Studio","ffffff","3f52bc",71],
 ["Solar Type","Manga","fff122","ff283a",7]
].forEach(function(a,i){
    var base=presets.filter(function(p){return p.cat===TY&&p.name===a[1];})[0];
    add(TY,a[0],"layered extruded title glow объем текст приз",function(x){
        base.run(x);
        (x.created.length?x.created:x.layers).forEach(function(l){
            var p=source(l),d=p.value;d.fillColor=rgb(a[2]);d.tracking=a[4];p.setValue(d);
            if(x.created.length)centerText(l,x,.5,.5,x.w*.85);
            effect(l,"Drop Shadow",{1:rgb(a[3]),2:98,3:174,4:(9+i)*x.unit,5:1});
            if(i%2===0)effect(l,"Bevel Alpha",{1:4*x.unit,4:.71});
            else effect(l,"Glow",{2:69,3:30*x.unit,4:.63,7:2,13:rgb(a[3]),14:rgb(a[3])});
        });
    },"Title");
});
// Compound cut accents and stylized lighting.
cross("Whip to White","beast strobe flash вспышка",function(x){smear(x,-8,.23,4);flash(x,3);shine(x,1.2);});
cross("Focal Pivot","pivot zoom фокус",function(x){zoom(x,52,-15);lens(x,58,.23,.29);blur(x,16);});
cross("Tail Lights","race drift streak",function(x){smear(x,169,.17,-7);flare(x,"ff2c28",-16,142);streak(x,122,64);});
cross("Split Spectrum","rgb tape помехи",function(x){fringe(x,69);wobble(x,32,73);streak(x,74,90);});
cross("Violet Eclipse","violet bloom затемнение",function(x){zoom(x,23,6);shine(x,3,"8b31ff");flash(x,-5);});
cross("Turbo Fold","fold twist изгиб",function(x){wobble(x,126,274,2);zoom(x,80,27);lens(x,40,.5,.67);});
cross("Rocket Trail","rocket flame огонь",function(x){smear(x,-63,.32,12);shine(x,2,"ff6600");fringe(x,23);});
cross("Lens Kick","glass snap линза",function(x){burst(x,"Optics Compensation",1,93,{2:true});zoom(x,23);streak(x,63,0);});
cross("Solar Blink","shutter flare flash",function(x){flare(x,"ffd591",14,243);blur(x,23);flash(x,1.2);});
cross("Codec Burst","digital glitch глитч",function(x){burst(x,"VR Digital Glitch",6,69,{8:11,19:55});fringe(x,40);flash(x,-.5);});
[
 ["Gold Rim","ffcc6b",23,39,108,17],["Arena Blue","159bff",44,110,231,85],
 ["Toxic Pulse","d0ff28",36,21,84,123],["Ruby Ribbon","ff1155",17,80,127,58],
 ["Cool Satin","99d2ff",65,161,81,-52],["Sun Stripe","ffd214",46,195,168,39],
 ["White Hot","ffffff",51,114,207,146],["Vapor Arc","df7afe",35,68,91,90],
 ["Prize Spark","67ff6c",41,45,155,24],["Laser Red","ff3720",40,20,216,-34]
].forEach(function(a,i){
    each(LIGHT,a[0],"light pulse sweep glow блик свечение",function(x,l,s){
        var w=l.width||x.w,h=l.height||x.h;
        var g=effect(l,"Glow",{2:a[2],3:a[3]*x.unit,7:2,13:rgb(a[1]),14:rgb(a[1])});
        pulse(g.property(4),s,x.k*(.9+i*.11),0,i%2?.39:.57);
        var f=effect(l,"Light Sweep",{2:a[5],4:a[3]*x.unit,6:0,8:rgb(a[1])});
        var left=l.width?0:-w/2,cy=l.height?h*.5:0;
        var q=[left-.3*w,cy-h*.21],r=[left+1.3*w,cy+.21*h];
        ease(f.property(1),s,i%2?r:q,i%2?q:r);
        pulse(f.property(5),s,a[4]*x.k);pulse(f.property(6),s,65*x.k);
    },true);
});

// @media
var times={"79":1752,"80":6595,"81":1909,"82":2168,"83":3061,"84":8640,"85":7776,"86":627,"87":984,"88":360,"89":2000,"90":71378,"91":70078,"92":1045,"93":4156,"94":1959,"95":14106,"96":904,"97":384,"98":4824,"99":4885,"100":336,"101":15140,"102":1071,"103":552,"104":2749,"105":404,"106":1951,"107":1228,"108":21891,"109":2304,"110":2064,"111":6644,"112":1208,"113":5365,"114":1108,"115":5016,"116":16986,"117":1588,"118":3229,"119":914,"120":9973,"121":4189,"122":4789,"123":2012,"124":1202,"125":5825,"126":2529,"127":744,"128":6805,"129":2005,"130":4429,"131":1985,"132":1501,"133":4816,"134":13261,"135":2560,"136":2833,"137":4467,"138":1440,"139":9997,"140":1799,"141":21727,"142":9561,"143":336,"144":3924,"145":1927,"146":4704,"147":3808,"148":6966,"149":2369,"150":14279,"151":14167,"152":2560,"153":9973,"154":11341,"155":2039,"156":16901,"157":10083,"158":1621,"159":13248,"160":1463,"161":8831,"162":1360,"163":1245,"164":6661,"165":2608,"166":2340,"167":5053,"168":4045,"169":1021,"170":9840,"171":2090,"172":2160,"173":9848,"174":19019,"175":1933,"176":11050,"177":10936,"178":4385,"179":10017,"180":2773,"181":1091,"182":1045,"183":5797,"184":7885,"185":1997,"186":2763,"187":3924,"188":2229,"189":3720,"190":1377,"191":3781,"192":2160,"193":7549,"194":3657,"195":1210,"196":902,"197":1149,"198":2139,"199":1959,"200":1183,"201":3133,"202":15465,"203":1776,"204":1302,"205":1933,"206":1176,"207":2248,"208":1515,"209":1202,"210":2806,"211":1231,"212":2067,"213":8020,"214":18973,"215":750,"216":636,"217":3275,"218":1152,"219":9535,"220":1228,"221":555,"222":555,"223":1234,"224":2116,"225":2063,"226":1125,"227":1100,"228":1121,"229":22701,"230":1377,"231":500,"232":1528,"1496":167,"1497":142,"1498":142,"1499":103,"1500":105,"1501":110,"1502":108,"1503":112,"1504":775,"1505":671,"1506":690,"1507":667,"1508":587,"1509":371,"1510":371,"1511":371,"1512":371,"1513":371,"1514":271,"1515":249,"1516":249,"1517":249,"1518":245,"1519":1480,"1520":1741,"1521":697,"1522":654,"1523":299,"1524":161,"1525":115,"1526":161,"1527":135,"1528":138,"1529":238,"1530":429,"1531":244,"1532":169,"1533":396,"1534":231,"1535":207,"1536":207,"1537":207,"1538":207,"1539":541,"1540":541,"1541":541,"1542":541,"1543":541,"1544":165,"1545":356,"1546":115,"1547":204,"1548":131,"1549":373,"1550":249,"1551":233,"1552":482,"1553":211,"1554":269,"1555":141,"1556":116,"1557":251,"1558":107,"1559":938,"1560":870,"1561":805,"1562":992,"1563":830,"1564":779,"1565":779,"1566":779,"1567":779,"1568":779,"1569":489,"1570":350,"1571":494,"1572":344,"1573":559,"1574":543,"1575":655,"1576":489,"1577":528,"1578":657,"1579":609,"1580":616,"1581":515,"1582":654,"1583":534,"1584":649,"1585":536,"1586":458,"1587":474,"1588":536,"1589":431,"1590":402,"1591":542,"1592":455,"1593":543,"1594":527,"1595":569,"1596":570,"1597":541,"1598":498,"1599":115,"1600":180,"1601":132,"1602":137,"1603":144,"1604":156,"1605":172,"1606":131,"1607":212,"1608":202,"1609":310,"1610":310,"1611":310,"1612":310,"1613":310,"1614":263,"1615":263,"1616":263,"1617":263,"1618":263,"1619":330,"1620":330,"1621":330,"1622":330,"1623":330,"1624":61,"1625":92,"1626":90,"1627":94,"1628":120,"1629":97,"1630":12,"1631":7,"1632":22,"1633":7,"1634":148,"1635":314,"1636":314,"1637":323,"1638":290,"1639":539,"1640":322,"1641":491,"1642":132,"1643":188,"1644":188,"1645":284,"1646":162,"1647":165,"1648":534,"1649":105,"1650":497,"1651":500,"1652":192,"1653":139,"1654":276,"1655":123,"1656":121,"1657":692,"1658":132,"1659":132,"1660":17,"1661":27,"1662":12,"1663":20,"1664":258,"1665":258,"1666":212,"1667":418,"1668":526,"1669":380,"1670":183,"1671":225,"1672":222,"1673":258,"1674":258,"1675":212,"1676":418,"1677":526,"1678":380,"1679":183,"1680":225,"1681":222,"1682":148,"1683":314,"1684":314,"1685":323,"1686":100,"1687":162,"1688":491,"1689":333,"1690":330,"1691":333,"1692":139,"1693":139,"1694":124,"1695":325,"1696":325,"1697":1000,"1698":1000,"1699":1000,"1700":1000,"1701":1000,"1702":40,"1703":40,"1704":380,"1705":380,"1706":380,"1707":1941,"1708":60,"1709":60,"1710":615,"1711":608,"1712":500,"1713":497,"1714":609,"1715":608,"1716":612,"1717":45,"1718":20,"1719":55,"1720":137,"1721":137,"1722":139,"1723":63,"1724":721,"1725":1307,"1726":689,"1727":457,"1728":884,"1729":601,"1730":766,"1731":767,"1732":693,"1733":809,"1734":3064,"1735":601,"1736":584,"1737":598,"1738":457,"1739":601,"1740":601,"1741":636,"1742":672,"1743":937,"1744":732,"1745":493,"1746":631,"1747":170,"1748":227,"1749":266,"1750":256,"1751":227,"1752":256,"1753":213,"1754":616,"1755":546,"1756":227,"1757":356,"1758":834,"1759":460,"1760":285,"1761":170,"1762":371,"1763":227,"1764":184,"1765":208,"1766":704,"1767":827,"1768":1481,"1769":1380,"1770":1524,"1771":633,"1772":400,"1773":575,"1774":532,"1775":647,"1776":733,"1777":472,"1778":520,"1779":546,"1780":1100,"1781":1091,"1782":985,"1783":1132,"1784":1014,"1785":971,"1786":933,"1787":987,"1788":1009,"1789":781,"1790":546,"1791":1041,"1792":520,"1793":546,"1794":441,"1795":624,"1796":624,"1797":467,"1798":389,"1799":441,"1800":467,"1801":415,"1802":467,"1803":311,"1804":518,"1805":518,"1806":415,"1807":544,"1808":363,"1809":311,"1810":337,"1811":363,"1812":1202,"1813":650,"1814":676,"1815":859,"1816":467,"1817":1149,"1818":546,"1819":466,"1820":441,"1821":520,"1822":597,"1823":546,"1824":1451,"1825":1475,"1826":1535,"1827":1477,"1828":1426,"1829":849,"1830":866,"1831":684,"1832":721,"1833":728,"1834":1019,"1835":1228,"1836":1332,"1837":1202,"1838":1306,"1839":1202,"1840":91,"1841":53,"1842":83,"1843":38,"1844":35,"1845":57,"1846":66,"1847":224,"1848":55,"1849":66,"1850":110,"1851":109,"1852":172,"1853":312,"1854":388,"1855":294,"1856":51,"1857":25,"1858":35,"1859":253,"1860":356,"1861":330,"1862":433,"1863":381,"1864":318,"1865":356,"1866":407,"1867":356,"1868":381,"1869":279,"1870":381,"1871":228,"1872":279,"1873":202,"1874":304,"1875":364,"1876":356,"1877":433,"1878":433,"1879":512,"1880":483,"1881":330,"1882":330,"1883":305,"1884":421,"1885":417,"1886":312,"1887":347,"1888":213,"1889":329,"1890":259,"1891":1758,"1892":408,"1893":391,"1894":604,"1895":604,"1896":906,"1897":799,"1898":746,"1899":622,"1900":444,"1901":408,"1902":835,"1903":852,"1904":1048,"1905":373,"1906":426,"1907":515,"1908":284,"1909":506,"1910":524,"1911":746,"1912":639,"1913":613,"1914":515,"1915":284,"1916":281,"1917":746,"1918":746,"1919":959,"1920":275,"1921":290,"1922":417,"1923":1163,"1924":290,"1925":494,"1926":1002,"1927":956,"1928":1147,"1929":564,"1930":536,"1931":690,"1932":1324,"1933":569,"1934":569,"1935":797,"1936":793,"1937":993,"1938":881,"1939":923,"1940":811,"1941":462,"1942":391,"1943":888,"1944":870,"1945":1119,"1946":391,"1947":462,"1948":515,"1949":1740,"1950":391,"1951":373,"1952":639,"1953":622,"1954":852,"1955":781,"1956":746,"1957":604,"1958":408,"1959":933,"1960":1375,"1961":1387,"1962":1387,"1963":909,"1964":945,"1965":1375,"1966":1555,"1967":801,"1968":586,"1969":909,"1970":825,"1971":1256,"1972":1053,"1973":1375,"1974":945,"1975":909,"1976":277,"1977":477,"1978":231,"1979":769,"1980":431,"1981":231,"1982":151,"1983":277,"1984":354,"1985":261,"1986":240,"1987":661,"1988":415,"1989":477,"1990":384,"1991":723,"1992":753,"1993":661,"1994":830,"1995":338,"1996":675,"1997":613,"1998":714,"1999":603,"2000":919,"2001":1413,"2002":400,"2003":446,"2004":477,"2005":415,"2006":249,"2007":283,"2008":242,"2009":269,"2010":323,"2011":276,"2012":242,"2013":256,"2014":256,"2015":215,"2016":846,"2017":338,"2018":338,"2019":308,"2020":600,"2021":569,"2022":446,"2023":261,"2024":1461,"2025":938,"2026":907,"2027":5000,"2028":5000,"2029":5000,"2030":5000,"2031":532,"2032":529,"2033":533,"2034":532,"2035":529,"2036":533,"2037":5000,"2038":5000,"2039":5000,"2040":5000,"2041":5000,"2042":778,"2043":1357,"2044":1256,"2045":1554,"2046":1980,"2047":954,"2048":954,"2049":955,"2050":956,"2051":955,"2052":635,"2053":688,"2054":471,"2055":777,"2056":390,"2057":677,"2058":721,"2059":744,"2060":716,"2061":693,"2062":236,"2063":236,"2064":255,"2065":255,"2066":279,"2067":236,"2068":245,"2069":344,"2070":298,"2071":412,"2072":2000,"2073":1000,"2074":500,"2075":4710,"2076":5000,"2077":5000,"2078":5000,"2079":5000,"2080":5000,"2081":5000,"2082":5000,"2083":5000,"2084":5000,"2085":5000,"2086":5000,"2087":5000,"2088":5000,"2089":5000,"2090":5000,"2091":5000,"2092":5000,"2093":5000,"2094":5000,"2095":5000,"2096":5000,"2097":5000,"2098":5000,"2099":5000,"2100":488,"2101":570,"2102":582,"2103":577,"2104":706,"2105":611,"2106":696,"2107":669,"2108":466,"2109":616,"2110":1297,"2111":626,"2112":1138,"2113":1277,"2114":597,"2115":726,"2116":888,"2117":603,"2118":784,"2119":1344,"2120":1225,"2121":1136,"2122":1251,"2123":761,"2124":494,"2125":657,"2126":535,"2127":1252,"2128":873,"2129":565,"2130":1009,"2131":623,"2132":1234,"2133":494,"2134":648,"2135":672,"2136":712,"2137":787,"2138":725,"2139":1254,"2140":1286,"2141":1075,"2142":876,"2143":649,"2144":1195,"2145":940,"2146":652,"2147":672,"2148":630,"2149":771,"2150":747,"2151":761,"2152":772,"2153":853,"2154":563,"2155":640,"2156":1534,"2157":657,"2158":1079,"2159":1378,"2160":651,"2161":695,"2162":676,"2163":1050,"2164":744,"2165":811,"2166":1263,"2167":1107,"2168":1232,"2169":1425,"2170":797,"2171":688,"2172":740,"2173":542,"2174":952,"2175":1032,"2176":602,"2177":1381,"2178":854,"2179":985,"2180":608,"2181":667,"2182":922,"2183":968,"2184":818,"2185":1236,"2186":1342,"2187":1121,"2188":960,"2189":707,"2190":1369,"2191":1008,"2192":961,"2193":1031,"2194":915,"2195":1000,"2196":1069,"2197":1115,"2198":1092,"2199":1169,"2200":769,"2201":1031,"2202":1630,"2203":1507,"2204":1223,"2205":1654,"2206":2077,"2207":1169,"2208":1592,"2209":1154,"2210":931,"2211":1692,"2212":1869,"2213":1769,"2214":1184,"2215":1131,"2216":961,"2217":1446,"2218":1423,"2219":1338,"2220":1207,"2221":1692,"2222":1031,"2223":1354,"2224":1454,"2225":1515,"2226":1707,"2227":1638,"2228":1730,"2229":1438,"2230":1892,"2231":1108,"2232":1346,"2233":1161,"2234":1423,"2235":1384,"2236":1254};var frames={"0":57,"1":64,"2":64,"3":64,"4":64,"5":64,"6":64,"7":64,"8":64,"9":64,"10":64,"11":64,"12":64,"13":64,"14":64,"15":64,"16":64,"17":64,"18":64,"19":64,"20":64,"21":64,"22":64,"23":64,"24":64,"25":64,"26":59,"27":17,"28":17,"29":64,"30":64,"31":64,"32":64,"33":64,"34":10,"35":28,"36":64,"37":40,"38":64,"39":64,"40":21,"41":64,"42":64,"43":54,"44":64,"45":64,"46":64,"47":64,"48":17,"49":64,"50":64,"53":49,"54":64,"56":64,"57":64,"58":64,"59":43,"60":64,"61":64,"62":64,"63":64,"64":64,"65":64,"66":64,"67":64,"68":64,"69":64,"70":64,"71":64,"72":64,"73":64,"74":63,"75":64,"76":64,"77":64,"78":64,"202":64,"1105":64,"1106":64,"1107":64,"1108":64,"1109":64,"1110":64,"1111":64,"1112":64,"1113":64,"1114":64,"1115":64,"1116":64,"1121":64,"1122":64,"1123":64,"1124":64,"1125":64,"1126":64,"1127":64,"1128":64,"1129":64,"1130":64,"1131":64,"1132":64,"1133":64,"1134":64,"2237":64};
var media=[
["Stock/001 Fireball Impact.mp4","screen","Fireball Impact","fire explosion blast огонь взрыв"],
["Stock/002 Wide Explosion.mp4","screen","Wide Explosion","fire blast взрыв огонь"],
["Stock/003 Flame Detail.mp4","screen","Flame Detail","flames огонь пламя"],
["Stock/004 Tesla Arc.mp4","screen","Tesla Arc","lightning молния ток"],
["Stock/005 Golden Fireworks.mp4","screen","Golden Fireworks","салют фейерверк"],
["Stock/006 Firework Sky.mp4","screen","Firework Sky","салют фейерверк"],
["Stock/007 Night Salute.mp4","screen","Night Salute","fireworks салют фейерверк"],
["Stock/008 City Bokeh.mp4","screen","City Bokeh","боке"],
["Stock/009 Street Defocus.mp4","screen","Street Defocus","bokeh боке"],
["Stock/010 Amber Bokeh.mp4","screen","Amber Bokeh","боке"],
["Overlays/001 AnimeLinesRun.mp4","screen","Manga Speed Lines","аниме скорость"],
["Overlays/002 ashes.mp4","screen","Ash Cloud","пепел"],
["Overlays/003 fire.mp4","screen","Red Embers","огонь искры"],
["Overlays/004 fireoverlay1.mp4","screen","Rising Sparks","огонь искры"],
["Overlays/005 flicker1.mp4","screen","Dark Flicker"],
["Overlays/006 flicker2.mp4","screen","Flash Flicker"],
["Overlays/007 Light Leak Collection.mp4","screen","Light Leak Collection","засветка"],
["Overlays/008 glow.mp4","screen","Warm Sun Rays","солнце лучи"],
["Overlays/009 graphupgreen.mp4","screen","Growth Chart","график"],
["Overlays/010 HolySpotlight.mp4","screen","Spotlight"],
["Overlays/011 lightning.mp4","screen","Lightning","молния"],
["Overlays/012 Overlay 1.mp4","screen","Chains"],
["Overlays/013 Overlay 10.mp4","screen","Electric Blue"],
["Overlays/014 Overlay 13.mp4","screen","Pink Sparks"],
["Overlays/015 Overlay 2.mp4","screen","Overlay 2"],
["Overlays/016 Overlay 3.mp4","screen","Overlay 3"],
["Overlays/017 Overlay 4.mp4","screen","Sparkle Pop"],
["Overlays/018 Overlay 6.mp4","screen","Pixel Staircase"],
["Overlays/019 Overlay 8.mp4","screen","Corner Flare"],
["Overlays/020 Overlays 020.mp4","screen","Dust Glow"],
["Overlays/021 overlaylight.mp4","screen","White Light Rays"],
["Overlays/022 Overlays 022.mp4","screen","Dust Particles","пыль частицы"],
["Overlays/023 smokeoverlay.mp4","screen","Smoke","дым"],
["Overlays/024 VHSGrain.mp4","screen","VHS Grain"],
["Overlays/025 Film Burn Orange.mp4","screen","Film Burn Orange"],
["Reactions/001 Airhorn.mp4","green"],
["Impact/001 Anime Speedlines Overlay.mp4","screen"],
["Reactions/002 Click. NICE.mp4","normal"],
["Impact/002 Color Overlay.mp4","screen"],
["Impact/003 Confetti.mp4","green","Confetti","конфетти"],
["Green screen/001 Doot Doot Skeleton Greenscreen.mp4","green"],
["Impact/004 Explosion Overlay 2 (No Sound).mp4","screen","Explosion Close","взрыв"],
["Impact/005 Explosion Overlay 3.mp4","green","Explosion Green","взрыв"],
["Impact/006 Explosion Overlay.mp4","screen","Explosion Center","взрыв"],
["Impact/007 Fire Overlay.mp4","screen","Fire Sparks","огонь искры"],
["Green screen/002 Flames Green Screen.mp4","green"],
["Impact/008 Glitch Overlay 2.mp4","screen"],
["Impact/009 Glitch Overlay 3.mp4","screen"],
["Impact/010 Glitch Overlay 4.mp4","screen"],
["Impact/011 Glitch Overlay.mp4","screen"],
["Reactions/003 Hitmarker Spam.mp4","green"],
["Stickers/001 Hitmarker.png","sticker"],
["Stickers/002 Instagram tag.png","sticker"],
["Reactions/004 JonTron WTF.mp4","normal"],
["Impact/012 Loading Circle.mp4","normal","Loading Intro"],
["Stickers/003 location pin.png","sticker"],
["Reactions/005 MEME.mp4","green"],
["Impact/013 Missile Explosion.mp4","green","Missile Explosion","взрыв"],
["Impact/014 No signal glitch effect tv.mp4","normal"],
["Reactions/006 OOOHHHHHH.mp4","green"],
["Impact/015 Particles 2.mp4","screen"],
["Impact/016 Particles.mp4","screen"],
["Green screen/003 RAIN GREEN SCREEN.mp4","green"],
["Impact/017 Smoke Overlay.mp4","screen","Smoke Overlay","дым"],
["Green screen/004 TRIGGERED Green Screen.mp4","green"],
["Impact/018 TV Static.mp4","screen"],
["Impact/019 VHS.mp4","green"],
["Reactions/007 WOW Guy.mp4","green"],
["Reactions/008 YOLO.mp4","green"],
["Reactions/009 manshocked.mp4","normal"],
["Reactions/010 manthinking.mp4","normal"],
["Green screen/005 footage 04.mp4","green","Thumbs Up"],
["Green screen/006 footage 07.mp4","green","Fail Stamp"],
["Green screen/007 footage 12.mp4","green","Game Over"],
["Green screen/008 footage 15.mp4","green","Spinner"],
["Green screen/009 footage 34.mp4","green","Video Play"],
["Green screen/010 footage 74.mp4","green","Pixel Like"],
["Green screen/011 footage 81.mp4","green","Messenger"],
["Green screen/012 footage 86.mp4","green","Type Bar"],
["SFX/001 awww.mp3","audio"],
["SFX/002 baby lauhging shitpost.mp3","audio"],
["SFX/003 BUILD UP.mp3","audio"],
["SFX/004 Camera Flash.mp3","audio"],
["SFX/005 Cash Register (Kaching)  ().mp3","audio","Cash Register (Kaching)"],
["SFX/006 Cave3 0 900 pitch.mp3","audio"],
["SFX/007 Cave3.mp3","audio"],
["SFX/008 Censor beep.mp3","audio"],
["SFX/009 clean fast swoosh.mp3","audio"],
["SFX/010 Click sound best.wav","audio"],
["SFX/011 Data Transfer.wav","audio"],
["SFX/012 disc11.mp3","audio"],
["SFX/013 Disk11.mp3","audio"],
["SFX/014 ekh.mp3","audio"],
["SFX/015 Enter.mp3","audio"],
["SFX/016 Fade In.mp3","audio"],
["SFX/017 Game Counter or Digital Data Readout Sound Pack.mp3","audio"],
["SFX/018 Glitch 2.wav","audio"],
["SFX/019 keyboard press.mp3","audio"],
["SFX/020 kids yeyy.mp3","audio"],
["SFX/021 Loading Bar Effect.mp3","audio"],
["SFX/022 Mouse Click.mp3","audio"],
["SFX/023 ohio ahh.wav","audio"],
["SFX/024 Paper Slide.wav","audio"],
["SFX/025 pop 6.mp3","audio"],
["SFX/026 Rewind.mp3","audio"],
["SFX/027 rm click (2).wav","audio"],
["SFX/028 rm whoosh.wav","audio"],
["SFX/029 Short whoose 1.mp3","audio"],
["SFX/030 skibidichoir.mp3","audio"],
["SFX/031 Slide.mp3","audio"],
["SFX/032 SOUND 1.mp3","audio"],
["SFX/033 stupid stfu.mp3","audio"],
["SFX/034 syfm.mp3","audio"],
["Viral SFX/001 aayen.mp3","audio"],
["Viral SFX/002 Achcha... Amir Khan.mp3","audio"],
["Viral SFX/003 African boy crying then laughing.mp3","audio"],
["Viral SFX/004 african news reporter laughing.mp3","audio"],
["Viral SFX/005 ahh.mp3","audio"],
["Viral SFX/006 Ahhhh scary.mp3","audio"],
["Viral SFX/007 ahhn.mp3","audio"],
["Viral SFX/008 alo wala kalo s.mp3","audio"],
["Viral SFX/009 Anime wow.mp3","audio"],
["Viral SFX/010 Are o bhai oye.mp3","audio"],
["Viral SFX/011 Aww.mp3","audio"],
["Viral SFX/012 ayeeee.mp3","audio"],
["Viral SFX/013 baby funny laugh Happy.mp3","audio"],
["Viral SFX/014 bad to the bone meme.mp3","audio"],
["Viral SFX/015 baigan.mp3","audio"],
["Viral SFX/016 bap re meme sounds.mp3","audio"],
["Viral SFX/017 Bruh.mp3","audio"],
["Viral SFX/018 Car brake.mp3","audio"],
["Viral SFX/019 Cartoon laugh (Best).mp3","audio"],
["Viral SFX/020 chalo meme.mp3","audio"],
["Viral SFX/021 Chinese girl Laugh.mp3","audio"],
["Viral SFX/022 Chinese laughing man singing.mp3","audio"],
["Viral SFX/023 claps3x.mp3","audio"],
["Viral SFX/024 Comedy Flute.mp3","audio"],
["Viral SFX/025 confuse.mp3","audio"],
["Viral SFX/026 correct sfx.mp3","audio"],
["Viral SFX/027 Crickets Awkward.mp3","audio"],
["Viral SFX/028 crow.mp3","audio"],
["Viral SFX/029 dog crying.mp3","audio"],
["Viral SFX/030 Dog laughing meme.mp3","audio"],
["Viral SFX/031 Dry fart.mp3","audio"],
["Viral SFX/032 Dun Dun Dunnn.mp3","audio"],
["Viral SFX/033 faaah.mp3","audio"],
["Viral SFX/034 FAHHH (Meme ) Fun Zone Guy.mp3","audio"],
["Viral SFX/035 Fail 2.mp3","audio"],
["Viral SFX/036 Falling.mp3","audio"],
["Viral SFX/037 Fart.mp3","audio"],
["Viral SFX/038 funny bgm chinese 14 seconds.mp3","audio"],
["Viral SFX/039 funny bgm chinese remix 14 seconds.mp3","audio"],
["Viral SFX/040 funny 82hiegE.mp3","audio"],
["Viral SFX/041 Ghost Laughing.mp3","audio"],
["Viral SFX/042 ghost sound horror.mp3","audio"],
["Viral SFX/043 Glass Breaking.mp3","audio"],
["Viral SFX/044 God Have Mercy Upon Us Funny Laugh Comedy.mp3","audio"],
["Viral SFX/045 Hahaha 10 sec.mp3","audio"],
["Viral SFX/046 Hehe Boi.mp3","audio"],
["Viral SFX/047 Hey Jesus meme African Meme Center.mp3","audio"],
["Viral SFX/048 Heyyy nigerian.mp3","audio"],
["Viral SFX/049 hieu roi ma.mp3","audio"],
["Viral SFX/050 huh.mp3","audio"],
["Viral SFX/051 humundi koi ki re.mp3","audio"],
["Viral SFX/052 Idol audition laughing.mp3","audio"],
["Viral SFX/053 jesus sabinus Nigerian comedy.mp3","audio"],
["Viral SFX/054 jhukega nahi sala pushpa.mp3","audio"],
["Viral SFX/055 Kids Cheering.mp3","audio"],
["Viral SFX/056 lekin 1second.mp3","audio"],
["Viral SFX/057 Lol.mp3","audio"],
["Viral SFX/058 MaaTari Ho Bhai indian meme sound GAMER GFX SOUND.mp3","audio"],
["Viral SFX/059 Metal Gear Alert.mp3","audio"],
["Viral SFX/060 nice.mp3","audio"],
["Viral SFX/061 nigerian happy viral laugh.mp3","audio"],
["Viral SFX/062 nigerian laugh + viral music.mp3","audio"],
["Viral SFX/063 Oh No (Best).mp3","audio"],
["Viral SFX/064 oh no no no Funny laugh.mp3","audio"],
["Viral SFX/065 Oh No TikTok Remix.mp3","audio"],
["Viral SFX/066 people laugh.mp3","audio"],
["Viral SFX/067 prank laugh.mp3","audio"],
["Viral SFX/068 Puk.mp3","audio"],
["Viral SFX/069 Punch 1.mp3","audio"],
["Viral SFX/070 Punch 2.mp3","audio"],
["Viral SFX/071 pushpa pushpa raj.mp3","audio"],
["Viral SFX/072 Rajpal Yadav Shocking.mp3","audio"],
["Viral SFX/073 Record Scratch 2.mp3","audio"],
["Viral SFX/074 rise.mp3","audio"],
["Viral SFX/075 RIZZ.mp3","audio"],
["Viral SFX/076 scratch.mp3","audio"],
["Viral SFX/077 single note suspense.mp3","audio"],
["Viral SFX/078 slap.mp3","audio"],
["Viral SFX/079 Sponge Bob disappointed.mp3","audio"],
["Viral SFX/080 Sudden Suspense.mp3","audio"],
["Viral SFX/081 Suspense 1.mp3","audio"],
["Viral SFX/082 Suspense 2.mp3","audio"],
["Viral SFX/083 think chinese.mp3","audio"],
["Viral SFX/084 Tui tui.mp3","audio"],
["Viral SFX/085 Twing (Best).mp3","audio"],
["Viral SFX/086 uii.mp3","audio"],
["Viral SFX/087 vine boom.mp3","audio"],
["Viral SFX/088 watt.mp3","audio"],
["Viral SFX/089 what meme.mp3","audio"],
["Viral SFX/090 Wheezing Laugh Sound.mp4","audio"],
["Viral SFX/091 Wow (Best).mp3","audio"],
["Viral SFX/092 xoet.mp3","audio"],
["Viral SFX/093 YAHOO (Best).mp3","audio"],
["Viral SFX/094 Ye le sms ringtone.mp3","audio"],
["Viral SFX/095 yeah boy.mp3","audio"],
["Viral SFX/096 Yeah.mp3","audio"],
["Viral SFX/097 Yeet.mp3","audio"],
["Viral SFX/098 Yooooooooooo.mp3","audio"],
["Viral SFX/099 yt1s wU4BGgD.mp3","audio"],
["SFX/035 TING.mp3","audio"],
["SFX/036 trumpet mexicna.mp3","audio"],
["SFX/037 typing.mp3","audio"],
["SFX/038 Whoosh Digital 01.wav","audio"],
["SFX/039 Whoosh Fast 01.wav","audio"],
["SFX/040 Wine Glass Shatter.mp3","audio"],
["SFX/041 Wrong Answer.mp3","audio"],
["SFX/042 yba desert anime.mp3","audio"],
["SFX/043 SFX 043.mp3","audio"],
["SFX/044 Bright Ui Click Sound.mp3","audio"],
["SFX/045 Bright Ui Click Sound.wav","audio","Bright Ui Click Sound 045"],
["SFX/046 Button Press Device.wav","audio"],
["SFX/047 Click Ding.mp3","audio"],
["SFX/048 Click Ding.wav","audio","Click Ding 048"],
["SFX/049 Click.wav","audio"],
["SFX/050 Device Enter Button 10.wav","audio"],
["SFX/051 Device Switch Button.wav","audio"],
["SFX/052 iPhone Keyboard Typing Sound.mp3","audio"],
["SFX/053 UI Button Flick Sci Fi Bubble.wav","audio"],
["SFX/054 Ui Click Bubble 02.wav","audio"],
["SFX/055 User Interface Button.wav","audio"],
["Graphics/001 Graphics 001.png","sticker"],
["Graphics/002 KS note 01.png","sticker"],
["Graphics/003 KS note 02.png","sticker"],
["Graphics/004 KS note 03.png","sticker"],
["Graphics/005 KS note 04.png","sticker"],
["Graphics/006 KS note 05.png","sticker"],
["Graphics/007 KS note 06.png","sticker"],
["Graphics/008 KS note 07.png","sticker"],
["Graphics/009 KS note 08.png","sticker"],
["Graphics/010 KS note 09.png","sticker"],
["Graphics/011 KS note 10.png","sticker"],
["Graphics/012 KS note 11.png","sticker"],
["Graphics/013 KS note 12.png","sticker"],
["Graphics/014 KS note 13.png","sticker"],
["Graphics/015 KS note 14.png","sticker"],
["Graphics/016 KS note 15.png","sticker"],
["Graphics/017 KS note 16.png","sticker"],
["Graphics/018 KS note 17.png","sticker"],
["Graphics/019 KS note 18.png","sticker"],
["Graphics/020 KS note 19.png","sticker"],
["Graphics/021 KS note 20.png","sticker"],
["Graphics/022 KS note 21.png","sticker"],
["Graphics/023 KS note 22.png","sticker"],
["Graphics/024 KS note 23.png","sticker"],
["Graphics/025 KS note 24.png","sticker"],
["Graphics/026 KS note 25.png","sticker"],
["Graphics/027 KS note 26.png","sticker"],
["Graphics/028 KS note 27.png","sticker"],
["Graphics/029 KS note 28.png","sticker"],
["Graphics/030 KS note 29.png","sticker"],
["Graphics/031 KS note 30.png","sticker"],
["Graphics/032 KS note 31.png","sticker"],
["Graphics/033 KS note 32.png","sticker"],
["Graphics/034 KS note 33.png","sticker"],
["Graphics/035 KS note 34.png","sticker"],
["Graphics/036 KS note 35.png","sticker"],
["Graphics/037 KS note 36.png","sticker"],
["Graphics/038 KS note 37.png","sticker"],
["Graphics/039 KS note 38.png","sticker"],
["Graphics/040 KS note 39.png","sticker"],
["Graphics/041 KS note 40.png","sticker"],
["Graphics/042 KS note 41.png","sticker"],
["Graphics/043 KS note 42.png","sticker"],
["Graphics/044 KS note 43.png","sticker"],
["Graphics/045 KS note 44.png","sticker"],
["Graphics/046 KS note 45.png","sticker"],
["Graphics/047 KS note 46.png","sticker"],
["Graphics/048 KS note 47.png","sticker"],
["Graphics/049 KS note 48.png","sticker"],
["Graphics/050 KS note 49.png","sticker"],
["Graphics/051 KS note 50.png","sticker"],
["Graphics/052 KS note 51.png","sticker"],
["Graphics/053 KS note 52.png","sticker"],
["Graphics/054 KS note 53.png","sticker"],
["Graphics/055 KS note 54.png","sticker"],
["Graphics/056 KS note 55.png","sticker"],
["Graphics/057 KS note 56.png","sticker"],
["Graphics/058 KS note 57.png","sticker"],
["Graphics/059 KS note 58.png","sticker"],
["Graphics/060 KS note 59.png","sticker"],
["Graphics/061 KS note 60.png","sticker"],
["Graphics/062 KS note 61.png","sticker"],
["Graphics/063 KS note 62.png","sticker"],
["Graphics/064 KS note 63.png","sticker"],
["Graphics/065 KS note 64.png","sticker"],
["Graphics/066 KS note 65.png","sticker"],
["Graphics/067 KS note 66.png","sticker"],
["Widgets/001 Widgets 001.png","sticker"],
["Widgets/002 Widgets 002.png","sticker"],
["Widgets/003 484418f5 f7a6 4026 b38d 4907544ef1cf.png","sticker"],
["Widgets/004 Widgets 004.png","sticker"],
["Widgets/005 a8ae645a 1bc3 4721 91dd 1557977473f5.png","sticker"],
["Widgets/006 basdb.png","sticker"],
["Widgets/007 Brushes.png","sticker"],
["Widgets/008 Buy it.png","sticker"],
["Widgets/009 circle x 2 1.png","sticker"],
["Widgets/010 cube 3 1.png","sticker"],
["Widgets/011 cube holes 2 1.png","sticker"],
["Widgets/012 double cross 2 1.png","sticker"],
["Widgets/013 double cross x 2 1.png","sticker"],
["Widgets/014 fasdf.png","sticker"],
["Widgets/015 GUNGLOWPNG.png","sticker"],
["Widgets/016 pfvjr.png","sticker"],
["Widgets/017 pngwing.com.png","sticker"],
["Widgets/018 px Grid.png","sticker"],
["Widgets/019 t shape 2 1.png","sticker"],
["Widgets/020 telegram (1).png","sticker"],
["Widgets/021 telegram 1.png","sticker"],
["Widgets/022 triangulate circle 2 1.png","sticker"],
["Widgets/023 trophys.png","sticker"],
["Widgets/024 unknown.png","sticker"],
["Widgets/025 untitled1.png","sticker"],
["Widgets/026 Widgets 026.png","sticker"],
["Widgets/027 Vector.png","sticker"],
["Widgets/028 Widgets 028.png","sticker"],
["Widgets/029 Widgets 029.png","sticker"],
["Widgets/030 Widgets 030.png","sticker"],
["Charts/001 Charts 001.png","sticker"],
["Charts/002 Charts 002.png","sticker"],
["Charts/003 Charts 003.png","sticker"],
["Charts/004 Charts 004.png","sticker"],
["Charts/005 Charts 005.png","sticker"],
["Charts/006 Charts 006.png","sticker"],
["Charts/007 Charts 007.png","sticker"],
["Charts/008 eb6ff221 d0fa 4a4a b375 ca272b9bfe1c.png","sticker"],
["Charts/009 f08f645d b3eb 488b bcb9 49094df4ed97.png","sticker"],
["Charts/010 ticket no background.png","sticker"],
["Emoji/001 1st place medal.png","sticker"],
["Emoji/002 accordion.png","sticker"],
["Emoji/003 adhesive bandage.png","sticker"],
["Emoji/004 admission tickets.png","sticker"],
["Emoji/005 airplane.png","sticker"],
["Emoji/006 alarm clock.png","sticker"],
["Emoji/007 alembic.png","sticker"],
["Emoji/008 ambulance.png","sticker"],
["Emoji/009 american football.png","sticker"],
["Emoji/010 amphora.png","sticker"],
["Emoji/011 anchor.png","sticker"],
["Emoji/012 angry face with horns.png","sticker"],
["Emoji/013 anxious face with sweat.png","sticker"],
["Emoji/014 artist palette.png","sticker"],
["Emoji/015 atm sign.png","sticker"],
["Emoji/016 automobile.png","sticker"],
["Emoji/017 axe.png","sticker"],
["Emoji/018 baby.png","sticker"],
["Emoji/019 baby symbol.png","sticker"],
["Emoji/020 back arrow.png","sticker"],
["Emoji/021 backhand index pointing down.png","sticker"],
["Emoji/022 backhand index pointing left.png","sticker"],
["Emoji/023 backhand index pointing right.png","sticker"],
["Emoji/024 backhand index pointing up.png","sticker"],
["Emoji/025 backpack.png","sticker"],
["Emoji/026 badminton.png","sticker"],
["Emoji/027 baggage claim.png","sticker"],
["Emoji/028 baguette bread.png","sticker"],
["Emoji/029 balance scale.png","sticker"],
["Emoji/030 balloon.png","sticker"],
["Emoji/031 bank.png","sticker"],
["Emoji/032 bar chart.png","sticker"],
["Emoji/033 barber pole.png","sticker"],
["Emoji/034 baseball.png","sticker"],
["Emoji/035 basket.png","sticker"],
["Emoji/036 basketball.png","sticker"],
["Emoji/037 bat.png","sticker"],
["Emoji/038 bathtub.png","sticker"],
["Emoji/039 battery.png","sticker"],
["Emoji/040 beach with umbrella.png","sticker"],
["Emoji/041 beaming face with smiling eyes.png","sticker"],
["Emoji/042 bear.png","sticker"],
["Emoji/043 bed.png","sticker"],
["Emoji/044 bell.png","sticker"],
["Emoji/045 bellhop bell.png","sticker"],
["Emoji/046 bikini.png","sticker"],
["Emoji/047 billed cap.png","sticker"],
["Emoji/048 biohazard.png","sticker"],
["Emoji/049 black circle.png","sticker"],
["Emoji/050 black flag.png","sticker"],
["Emoji/051 black heart.png","sticker"],
["Emoji/052 black large square.png","sticker"],
["Emoji/053 blue book.png","sticker"],
["Emoji/054 blue heart.png","sticker"],
["Emoji/055 books.png","sticker"],
["Emoji/056 bottle with popping cork.png","sticker"],
["Emoji/057 bouquet.png","sticker"],
["Emoji/058 bow and arrow.png","sticker"],
["Emoji/059 boxing glove.png","sticker"],
["Emoji/060 briefcase.png","sticker"],
["Emoji/061 broom.png","sticker"],
["Emoji/062 brown heart.png","sticker"],
["Emoji/063 bubbles.png","sticker"],
["Emoji/064 building construction.png","sticker"],
["Emoji/065 butterfly.png","sticker"],
["Emoji/066 cactus.png","sticker"],
["Emoji/067 calendar.png","sticker"],
["Emoji/068 call me hand.png","sticker"],
["Emoji/069 camping.png","sticker"],
["Emoji/070 candle.png","sticker"],
["Emoji/071 candy.png","sticker"],
["Emoji/072 canoe.png","sticker"],
["Emoji/073 card file box.png","sticker"],
["Emoji/074 carousel horse.png","sticker"],
["Emoji/075 carpentry saw.png","sticker"],
["Emoji/076 castle.png","sticker"],
["Emoji/077 chains.png","sticker"],
["Emoji/078 chair.png","sticker"],
["Emoji/079 chart decreasing.png","sticker"],
["Emoji/080 chart increasing.png","sticker"],
["Emoji/081 chart increasing with yen.png","sticker"],
["Emoji/082 check mark button.png","sticker"],
["Emoji/083 cherry blossom.png","sticker"],
["Emoji/084 chicken.png","sticker"],
["Emoji/085 children crossing.png","sticker"],
["Emoji/086 chocolate bar.png","sticker"],
["Emoji/087 christmas tree.png","sticker"],
["Emoji/088 cinema.png","sticker"],
["Emoji/089 circus tent.png","sticker"],
["Emoji/090 clapper board.png","sticker"],
["Emoji/091 clapping hands.png","sticker"],
["Emoji/092 classical building.png","sticker"],
["Emoji/093 clinking beer mugs.png","sticker"],
["Emoji/094 clinking glasses.png","sticker"],
["Emoji/095 clipboard.png","sticker"],
["Emoji/096 closed book.png","sticker"],
["Emoji/097 cloud.png","sticker"],
["Emoji/098 cloud with lightning.png","sticker"],
["Emoji/099 cloud with lightning and rain.png","sticker"],
["Emoji/100 clown face.png","sticker"],
["Emoji/101 coat.png","sticker"],
["Emoji/102 cockroach.png","sticker"],
["Emoji/103 coffin.png","sticker"],
["Emoji/104 coin.png","sticker"],
["Emoji/105 cold face.png","sticker"],
["Emoji/106 collision.png","sticker"],
["Emoji/107 computer disk.png","sticker"],
["Emoji/108 confetti ball.png","sticker"],
["Emoji/109 construction.png","sticker"],
["Emoji/110 construction worker light skin tone.png","sticker"],
["Emoji/111 cookie.png","sticker"],
["Emoji/112 cooking.png","sticker"],
["Emoji/113 couch and lamp.png","sticker"],
["Emoji/114 Emoji 114.png","sticker"],
["Emoji/115 cowboy hat face.png","sticker"],
["Emoji/116 crescent moon.png","sticker"],
["Emoji/117 crocodile.png","sticker"],
["Emoji/118 cross mark button.png","sticker"],
["Emoji/119 crossed fingers.png","sticker"],
["Emoji/120 crossed flags.png","sticker"],
["Emoji/121 crossed swords.png","sticker"],
["Emoji/122 crown.png","sticker"],
["Emoji/123 crying face.png","sticker"],
["Emoji/124 crystal ball.png","sticker"],
["Emoji/125 dagger.png","sticker"],
["Emoji/126 department store.png","sticker"],
["Emoji/127 desert island.png","sticker"],
["Emoji/128 desktop computer.png","sticker"],
["Emoji/129 diamond with a dot.png","sticker"],
["Emoji/130 direct hit.png","sticker"],
["Emoji/131 dizzy face.png","sticker"],
["Emoji/132 dog.png","sticker"],
["Emoji/133 dog face.png","sticker"],
["Emoji/134 dolphin.png","sticker"],
["Emoji/135 door.png","sticker"],
["Emoji/136 dotted line face.png","sticker"],
["Emoji/137 doughnut.png","sticker"],
["Emoji/138 down arrow.png","sticker"],
["Emoji/139 down left arrow.png","sticker"],
["Emoji/140 down right arrow.png","sticker"],
["Emoji/141 downcast face with sweat.png","sticker"],
["Emoji/142 downwards button.png","sticker"],
["Emoji/143 drooling face.png","sticker"],
["Emoji/144 droplet.png","sticker"],
["Emoji/145 duck.png","sticker"],
["Emoji/146 ear of corn.png","sticker"],
["Emoji/147 eggplant.png","sticker"],
["Emoji/148 electric plug.png","sticker"],
["Emoji/149 envelope with arrow.png","sticker"],
["Emoji/150 evergreen tree.png","sticker"],
["Emoji/151 exploding head.png","sticker"],
["Emoji/152 expressionless face.png","sticker"],
["Emoji/153 eyes.png","sticker"],
["Emoji/154 face blowing a kiss.png","sticker"],
["Emoji/155 face holding back tears.png","sticker"],
["Emoji/156 face savoring food.png","sticker"],
["Emoji/157 face screaming in fear.png","sticker"],
["Emoji/158 face vomiting.png","sticker"],
["Emoji/159 face with diagonal mouth.png","sticker"],
["Emoji/160 face with hand over mouth.png","sticker"],
["Emoji/161 face with head bandage.png","sticker"],
["Emoji/162 face with monocle.png","sticker"],
["Emoji/163 face with open eyes and hand over mouth.png","sticker"],
["Emoji/164 face with peeking eye.png","sticker"],
["Emoji/165 face with raised eyebrow.png","sticker"],
["Emoji/166 face with spiral eyes.png","sticker"],
["Emoji/167 face with steam from nose.png","sticker"],
["Emoji/168 face with tears of joy.png","sticker"],
["Emoji/169 face with thermometer.png","sticker"],
["Emoji/170 factory.png","sticker"],
["Emoji/171 ferris wheel.png","sticker"],
["Emoji/172 ferry.png","sticker"],
["Emoji/173 file folder.png","sticker"],
["Emoji/174 fire.png","sticker"],
["Emoji/175 fire engine.png","sticker"],
["Emoji/176 firecracker.png","sticker"],
["Emoji/177 fish cake with swirl.png","sticker"],
["Emoji/178 flag afghanistan.png","sticker"],
["Emoji/179 flag algeria.png","sticker"],
["Emoji/180 flag andorra.png","sticker"],
["Emoji/181 flag ascension island.png","sticker"],
["Emoji/182 flag australia.png","sticker"],
["Emoji/183 flag azerbaijan.png","sticker"],
["Emoji/184 flag bahamas.png","sticker"],
["Emoji/185 flag bahrain.png","sticker"],
["Emoji/186 flag bangladesh.png","sticker"],
["Emoji/187 flag belgium.png","sticker"],
["Emoji/188 flag benin.png","sticker"],
["Emoji/189 flag bermuda.png","sticker"],
["Emoji/190 flag bosnia herzegovina.png","sticker"],
["Emoji/191 flag botswana.png","sticker"],
["Emoji/192 flag brazil.png","sticker"],
["Emoji/193 flag brunei.png","sticker"],
["Emoji/194 flag bulgaria.png","sticker"],
["Emoji/195 flag cameroon.png","sticker"],
["Emoji/196 flag canada.png","sticker"],
["Emoji/197 flag canary islands.png","sticker"],
["Emoji/198 flag cape verde.png","sticker"],
["Emoji/199 flag cayman islands.png","sticker"],
["Emoji/200 flag ceuta melilla.png","sticker"],
["Emoji/201 flag chad.png","sticker"],
["Emoji/202 flag chile.png","sticker"],
["Emoji/203 flag china.png","sticker"],
["Emoji/204 flag clipperton island.png","sticker"],
["Emoji/205 flag colombia.png","sticker"],
["Emoji/206 flag comoros.png","sticker"],
["Emoji/207 flag congo brazzaville.png","sticker"],
["Emoji/208 flag cook islands.png","sticker"],
["Emoji/209 flag costa rica.png","sticker"],
["Emoji/210 flag cote divoire.png","sticker"],
["Emoji/211 flag croatia.png","sticker"],
["Emoji/212 flag cuba.png","sticker"],
["Emoji/213 flag curacao.png","sticker"],
["Emoji/214 flag cyprus.png","sticker"],
["Emoji/215 flag czechia.png","sticker"],
["Emoji/216 flag dominican republic.png","sticker"],
["Emoji/217 flag ecuador.png","sticker"],
["Emoji/218 flag england.png","sticker"],
["Emoji/219 flag estonia.png","sticker"],
["Emoji/220 flag european union.png","sticker"],
["Emoji/221 flag finland.png","sticker"],
["Emoji/222 flag france.png","sticker"],
["Emoji/223 flag french guiana.png","sticker"],
["Emoji/224 flag gabon.png","sticker"],
["Emoji/225 flag germany.png","sticker"],
["Emoji/226 flag gibraltar.png","sticker"],
["Emoji/227 flag greece.png","sticker"],
["Emoji/228 flag greenland.png","sticker"],
["Emoji/229 flag guatemala.png","sticker"],
["Emoji/230 flag honduras.png","sticker"],
["Emoji/231 flag hong kong sar china.png","sticker"],
["Emoji/232 flag hungary.png","sticker"],
["Emoji/233 flag iceland.png","sticker"],
["Emoji/234 flag india.png","sticker"],
["Emoji/235 flag indonesia.png","sticker"],
["Emoji/236 flag iraq.png","sticker"],
["Emoji/237 flag ireland.png","sticker"],
["Emoji/238 flag israel.png","sticker"],
["Emoji/239 flag jamaica.png","sticker"],
["Emoji/240 flag japan.png","sticker"],
["Emoji/241 flag jordan.png","sticker"],
["Emoji/242 flag kenya.png","sticker"],
["Emoji/243 flag kiribati.png","sticker"],
["Emoji/244 flag kosovo.png","sticker"],
["Emoji/245 flag kuwait.png","sticker"],
["Emoji/246 flag laos.png","sticker"],
["Emoji/247 flag latvia.png","sticker"],
["Emoji/248 flag lebanon.png","sticker"],
["Emoji/249 flag liberia.png","sticker"],
["Emoji/250 flag libya.png","sticker"],
["Emoji/251 flag lithuania.png","sticker"],
["Emoji/252 flag luxembourg.png","sticker"],
["Emoji/253 flag madagascar.png","sticker"],
["Emoji/254 flag malawi.png","sticker"],
["Emoji/255 flag malaysia.png","sticker"],
["Emoji/256 flag mali.png","sticker"],
["Emoji/257 flag martinique.png","sticker"],
["Emoji/258 flag mexico.png","sticker"],
["Emoji/259 flag monaco.png","sticker"],
["Emoji/260 flag morocco.png","sticker"],
["Emoji/261 flag myanmar burma.png","sticker"],
["Emoji/262 flag namibia.png","sticker"],
["Emoji/263 flag nepal.png","sticker"],
["Emoji/264 flag netherlands.png","sticker"],
["Emoji/265 flag new zealand.png","sticker"],
["Emoji/266 flag nicaragua.png","sticker"],
["Emoji/267 flag niger.png","sticker"],
["Emoji/268 flag nigeria.png","sticker"],
["Emoji/269 flag norfolk island.png","sticker"],
["Emoji/270 flag north macedonia.png","sticker"],
["Emoji/271 flag norway.png","sticker"],
["Emoji/272 flag pakistan.png","sticker"],
["Emoji/273 flag palestinian territories.png","sticker"],
["Emoji/274 flag peru.png","sticker"],
["Emoji/275 flag philippines.png","sticker"],
["Emoji/276 flag pitcairn islands.png","sticker"],
["Emoji/277 flag poland.png","sticker"],
["Emoji/278 flag portugal.png","sticker"],
["Emoji/279 flag puerto rico.png","sticker"],
["Emoji/280 flag qatar.png","sticker"],
["Emoji/281 flag reunion.png","sticker"],
["Emoji/282 flag russia.png","sticker"],
["Emoji/283 flag rwanda.png","sticker"],
["Emoji/284 flag sao tome principe.png","sticker"],
["Emoji/285 flag saudi arabia.png","sticker"],
["Emoji/286 flag scotland.png","sticker"],
["Emoji/287 flag senegal.png","sticker"],
["Emoji/288 flag sierra leone.png","sticker"],
["Emoji/289 flag singapore.png","sticker"],
["Emoji/290 flag sint maarten.png","sticker"],
["Emoji/291 flag slovakia.png","sticker"],
["Emoji/292 flag slovenia.png","sticker"],
["Emoji/293 flag somalia.png","sticker"],
["Emoji/294 flag south africa.png","sticker"],
["Emoji/295 flag south korea.png","sticker"],
["Emoji/296 flag spain.png","sticker"],
["Emoji/297 flag st martin.png","sticker"],
["Emoji/298 flag sudan.png","sticker"],
["Emoji/299 flag svalbard jan mayen.png","sticker"],
["Emoji/300 flag sweden.png","sticker"],
["Emoji/301 flag switzerland.png","sticker"],
["Emoji/302 flag thailand.png","sticker"],
["Emoji/303 flag tunisia.png","sticker"],
["Emoji/304 flag turkey.png","sticker"],
["Emoji/305 flag turks caicos islands.png","sticker"],
["Emoji/306 flag tuvalu.png","sticker"],
["Emoji/307 flag uganda.png","sticker"],
["Emoji/308 flag ukraine.png","sticker"],
["Emoji/309 flag united arab emirates.png","sticker"],
["Emoji/310 flag united kingdom.png","sticker"],
["Emoji/311 flag united nations.png","sticker"],
["Emoji/312 flag united states.png","sticker"],
["Emoji/313 flag uruguay.png","sticker"],
["Emoji/314 flag us outlying islands.png","sticker"],
["Emoji/315 flag uzbekistan.png","sticker"],
["Emoji/316 flag vatican city.png","sticker"],
["Emoji/317 flag venezuela.png","sticker"],
["Emoji/318 flag vietnam.png","sticker"],
["Emoji/319 flag wales.png","sticker"],
["Emoji/320 flag western sahara.png","sticker"],
["Emoji/321 flag yemen.png","sticker"],
["Emoji/322 flag zimbabwe.png","sticker"],
["Emoji/323 flashlight.png","sticker"],
["Emoji/324 fleur de lis.png","sticker"],
["Emoji/325 flexed biceps.png","sticker"],
["Emoji/326 floppy disk.png","sticker"],
["Emoji/327 flying disc.png","sticker"],
["Emoji/328 flying saucer.png","sticker"],
["Emoji/329 folded hands.png","sticker"],
["Emoji/330 fork and knife with plate.png","sticker"],
["Emoji/331 four leaf clover.png","sticker"],
["Emoji/332 fox.png","sticker"],
["Emoji/333 french fries.png","sticker"],
["Emoji/334 frog.png","sticker"],
["Emoji/335 full moon face.png","sticker"],
["Emoji/336 funeral urn.png","sticker"],
["Emoji/337 game die.png","sticker"],
["Emoji/338 gear.png","sticker"],
["Emoji/339 gem stone.png","sticker"],
["Emoji/340 globe showing americas.png","sticker"],
["Emoji/341 globe showing europe africa.png","sticker"],
["Emoji/342 graduation cap.png","sticker"],
["Emoji/343 grapes.png","sticker"],
["Emoji/344 green book.png","sticker"],
["Emoji/345 green heart.png","sticker"],
["Emoji/346 grinning face with smiling eyes.png","sticker"],
["Emoji/347 grinning face with sweat.png","sticker"],
["Emoji/348 guide dog.png","sticker"],
["Emoji/349 guitar.png","sticker"],
["Emoji/350 hamburger.png","sticker"],
["Emoji/351 hammer.png","sticker"],
["Emoji/352 hammer and wrench.png","sticker"],
["Emoji/353 hamster.png","sticker"],
["Emoji/354 hand with index finger and thumb crossed.png","sticker"],
["Emoji/355 handshake.png","sticker"],
["Emoji/356 handshake no skin tone no skin tone.png","sticker"],
["Emoji/357 hatching chick.png","sticker"],
["Emoji/358 headphone.png","sticker"],
["Emoji/359 heart hands.png","sticker"],
["Emoji/360 heart on fire.png","sticker"],
["Emoji/361 heart with ribbon.png","sticker"],
["Emoji/362 high heeled shoe.png","sticker"],
["Emoji/363 high voltage.png","sticker"],
["Emoji/364 hospital.png","sticker"],
["Emoji/365 hot beverage.png","sticker"],
["Emoji/366 hot dog.png","sticker"],
["Emoji/367 hot face.png","sticker"],
["Emoji/368 hot pepper.png","sticker"],
["Emoji/369 hotel.png","sticker"],
["Emoji/370 hourglass done.png","sticker"],
["Emoji/371 hourglass not done.png","sticker"],
["Emoji/372 house.png","sticker"],
["Emoji/373 hugging face.png","sticker"],
["Emoji/374 hundred points.png","sticker"],
["Emoji/375 ice skate.png","sticker"],
["Emoji/376 identification card.png","sticker"],
["Emoji/377 inbox tray.png","sticker"],
["Emoji/378 index pointing at the viewer.png","sticker"],
["Emoji/379 index pointing up.png","sticker"],
["Emoji/380 input latin lowercase.png","sticker"],
["Emoji/381 input latin uppercase.png","sticker"],
["Emoji/382 japanese bargain button.png","sticker"],
["Emoji/383 japanese secret button.png","sticker"],
["Emoji/384 japanese symbol for beginner.png","sticker"],
["Emoji/385 joker.png","sticker"],
["Emoji/386 joystick.png","sticker"],
["Emoji/387 kaaba.png","sticker"],
["Emoji/388 key.png","sticker"],
["Emoji/389 keyboard.png","sticker"],
["Emoji/390 keycap 10.png","sticker"],
["Emoji/391 keycap digit eight 38 fe0f 20e3.png","sticker"],
["Emoji/392 keycap digit five 35 fe0f 20e3.png","sticker"],
["Emoji/393 keycap digit four 34 fe0f 20e3.png","sticker"],
["Emoji/394 keycap digit nine 39 fe0f 20e3.png","sticker"],
["Emoji/395 keycap digit one 31 fe0f 20e3.png","sticker"],
["Emoji/396 keycap digit seven 37 fe0f 20e3.png","sticker"],
["Emoji/397 keycap digit six 36 fe0f 20e3.png","sticker"],
["Emoji/398 keycap digit three 33 fe0f 20e3.png","sticker"],
["Emoji/399 keycap digit two 32 fe0f 20e3.png","sticker"],
["Emoji/400 keycap digit zero 30 fe0f 20e3.png","sticker"],
["Emoji/401 kick scooter.png","sticker"],
["Emoji/402 kiss woman man.png","sticker"],
["Emoji/403 kissing face.png","sticker"],
["Emoji/404 kissing face with closed eyes.png","sticker"],
["Emoji/405 kissing face with smiling eyes.png","sticker"],
["Emoji/406 kite.png","sticker"],
["Emoji/407 koala.png","sticker"],
["Emoji/408 laptop.png","sticker"],
["Emoji/409 large blue circle.png","sticker"],
["Emoji/410 large blue square.png","sticker"],
["Emoji/411 large brown circle.png","sticker"],
["Emoji/412 large brown square.png","sticker"],
["Emoji/413 large green circle.png","sticker"],
["Emoji/414 large green square.png","sticker"],
["Emoji/415 large orange circle.png","sticker"],
["Emoji/416 large orange diamond.png","sticker"],
["Emoji/417 large orange square.png","sticker"],
["Emoji/418 large purple circle.png","sticker"],
["Emoji/419 large purple square.png","sticker"],
["Emoji/420 large red circle.png","sticker"],
["Emoji/421 large red square.png","sticker"],
["Emoji/422 large yellow circle.png","sticker"],
["Emoji/423 large yellow square.png","sticker"],
["Emoji/424 last quarter moon face.png","sticker"],
["Emoji/425 last track button.png","sticker"],
["Emoji/426 leaf fluttering in wind.png","sticker"],
["Emoji/427 left arrow.png","sticker"],
["Emoji/428 left luggage.png","sticker"],
["Emoji/429 leftwards hand.png","sticker"],
["Emoji/430 light bulb.png","sticker"],
["Emoji/431 link.png","sticker"],
["Emoji/432 linked paperclips.png","sticker"],
["Emoji/433 lion.png","sticker"],
["Emoji/434 lipstick.png","sticker"],
["Emoji/435 litter in bin sign.png","sticker"],
["Emoji/436 locked with key.png","sticker"],
["Emoji/437 locomotive.png","sticker"],
["Emoji/438 lollipop.png","sticker"],
["Emoji/439 long drum.png","sticker"],
["Emoji/440 lotion bottle.png","sticker"],
["Emoji/441 lotus.png","sticker"],
["Emoji/442 loudly crying face.png","sticker"],
["Emoji/443 love letter.png","sticker"],
["Emoji/444 love you gesture.png","sticker"],
["Emoji/445 low battery.png","sticker"],
["Emoji/446 luggage.png","sticker"],
["Emoji/447 magic wand.png","sticker"],
["Emoji/448 magnet.png","sticker"],
["Emoji/449 magnifying glass tilted left.png","sticker"],
["Emoji/450 mahjong red dragon.png","sticker"],
["Emoji/451 man dancing.png","sticker"],
["Emoji/452 man getting massage.png","sticker"],
["Emoji/453 man judge light skin tone.png","sticker"],
["Emoji/454 man judge medium dark skin tone.png","sticker"],
["Emoji/455 man judge medium light skin tone.png","sticker"],
["Emoji/456 man mechanic light skin tone.png","sticker"],
["Emoji/457 man mechanic medium dark skin tone.png","sticker"],
["Emoji/458 man mechanic medium light skin tone.png","sticker"],
["Emoji/459 man office worker light skin tone.png","sticker"],
["Emoji/460 man office worker medium light skin tone.png","sticker"],
["Emoji/461 man office worker medium skin tone.png","sticker"],
["Emoji/462 man shrugging.png","sticker"],
["Emoji/463 man student light skin tone.png","sticker"],
["Emoji/464 man student medium dark skin tone.png","sticker"],
["Emoji/465 man student medium light skin tone.png","sticker"],
["Emoji/466 man surfing.png","sticker"],
["Emoji/467 man teacher light skin tone.png","sticker"],
["Emoji/468 man technologist light skin tone.png","sticker"],
["Emoji/469 man technologist medium dark skin tone.png","sticker"],
["Emoji/470 man technologist medium light skin tone.png","sticker"],
["Emoji/471 mans shoe.png","sticker"],
["Emoji/472 mantelpiece clock.png","sticker"],
["Emoji/473 maple leaf.png","sticker"],
["Emoji/474 martial arts uniform.png","sticker"],
["Emoji/475 mechanic medium dark skin tone.png","sticker"],
["Emoji/476 mechanic medium light skin tone.png","sticker"],
["Emoji/477 mechanic medium skin tone.png","sticker"],
["Emoji/478 melting face.png","sticker"],
["Emoji/479 memo.png","sticker"],
["Emoji/480 mending heart.png","sticker"],
["Emoji/481 microphone.png","sticker"],
["Emoji/482 microscope.png","sticker"],
["Emoji/483 middle finger.png","sticker"],
["Emoji/484 military medal.png","sticker"],
["Emoji/485 milky way.png","sticker"],
["Emoji/486 mirror.png","sticker"],
["Emoji/487 moai.png","sticker"],
["Emoji/488 mobile phone.png","sticker"],
["Emoji/489 money bag.png","sticker"],
["Emoji/490 monkey face.png","sticker"],
["Emoji/491 mosque.png","sticker"],
["Emoji/492 motor scooter.png","sticker"],
["Emoji/493 motorway.png","sticker"],
["Emoji/494 mouse face.png","sticker"],
["Emoji/495 mouth.png","sticker"],
["Emoji/496 movie camera.png","sticker"],
["Emoji/497 mushroom.png","sticker"],
["Emoji/498 musical keyboard.png","sticker"],
["Emoji/499 name badge.png","sticker"],
["Emoji/500 nauseated face.png","sticker"],
["Emoji/501 nazar amulet.png","sticker"],
["Emoji/502 necktie.png","sticker"],
["Emoji/503 nerd face.png","sticker"],
["Emoji/504 neutral face.png","sticker"],
["Emoji/505 new moon face.png","sticker"],
["Emoji/506 newspaper.png","sticker"],
["Emoji/507 next track button.png","sticker"],
["Emoji/508 night with stars.png","sticker"],
["Emoji/509 no bicycles.png","sticker"],
["Emoji/510 no entry.png","sticker"],
["Emoji/511 no littering.png","sticker"],
["Emoji/512 no mobile phones.png","sticker"],
["Emoji/513 no one under eighteen.png","sticker"],
["Emoji/514 no pedestrians.png","sticker"],
["Emoji/515 no smoking.png","sticker"],
["Emoji/516 non potable water.png","sticker"],
["Emoji/517 notebook.png","sticker"],
["Emoji/518 nut and bolt.png","sticker"],
["Emoji/519 octopus.png","sticker"],
["Emoji/520 ok button.png","sticker"],
["Emoji/521 old key.png","sticker"],
["Emoji/522 oncoming automobile.png","sticker"],
["Emoji/523 open book.png","sticker"],
["Emoji/524 open mailbox with raised flag.png","sticker"],
["Emoji/525 optical disk.png","sticker"],
["Emoji/526 orange book.png","sticker"],
["Emoji/527 orange heart.png","sticker"],
["Emoji/528 outbox tray.png","sticker"],
["Emoji/529 package.png","sticker"],
["Emoji/530 page facing up.png","sticker"],
["Emoji/531 page with curl.png","sticker"],
["Emoji/532 paintbrush.png","sticker"],
["Emoji/533 palm tree.png","sticker"],
["Emoji/534 palm up hand.png","sticker"],
["Emoji/535 panda.png","sticker"],
["Emoji/536 paperclip.png","sticker"],
["Emoji/537 party popper.png","sticker"],
["Emoji/538 partying face.png","sticker"],
["Emoji/539 passport control.png","sticker"],
["Emoji/540 pause button.png","sticker"],
["Emoji/541 peace symbol.png","sticker"],
["Emoji/542 pencil.png","sticker"],
["Emoji/543 people with bunny ears.png","sticker"],
["Emoji/544 person biking.png","sticker"],
["Emoji/545 person in tuxedo light skin tone.png","sticker"],
["Emoji/546 person in tuxedo medium dark skin tone.png","sticker"],
["Emoji/547 person in tuxedo medium light skin tone.png","sticker"],
["Emoji/548 person lifting weights.png","sticker"],
["Emoji/549 person rowing boat.png","sticker"],
["Emoji/550 person running.png","sticker"],
["Emoji/551 person swimming.png","sticker"],
["Emoji/552 person with crown.png","sticker"],
["Emoji/553 pig face.png","sticker"],
["Emoji/554 pile of poo.png","sticker"],
["Emoji/555 pill.png","sticker"],
["Emoji/556 ping pong.png","sticker"],
["Emoji/557 pirate flag.png","sticker"],
["Emoji/558 pistol.png","sticker"],
["Emoji/559 pizza.png","sticker"],
["Emoji/560 placard.png","sticker"],
["Emoji/561 place of worship.png","sticker"],
["Emoji/562 play button.png","sticker"],
["Emoji/563 play or pause button.png","sticker"],
["Emoji/564 playground slide.png","sticker"],
["Emoji/565 pleading face.png","sticker"],
["Emoji/566 plunger.png","sticker"],
["Emoji/567 police car.png","sticker"],
["Emoji/568 police car light.png","sticker"],
["Emoji/569 popcorn.png","sticker"],
["Emoji/570 potable water.png","sticker"],
["Emoji/571 pouting face.png","sticker"],
["Emoji/572 pregnant man.png","sticker"],
["Emoji/573 pregnant woman.png","sticker"],
["Emoji/574 printer.png","sticker"],
["Emoji/575 prohibited.png","sticker"],
["Emoji/576 purple heart.png","sticker"],
["Emoji/577 pushpin.png","sticker"],
["Emoji/578 puzzle piece.png","sticker"],
["Emoji/579 rabbit face.png","sticker"],
["Emoji/580 railway car.png","sticker"],
["Emoji/581 rainbow.png","sticker"],
["Emoji/582 rainbow flag.png","sticker"],
["Emoji/583 rat.png","sticker"],
["Emoji/584 razor.png","sticker"],
["Emoji/585 record button.png","sticker"],
["Emoji/586 recycling symbol.png","sticker"],
["Emoji/587 red heart.png","sticker"],
["Emoji/588 red paper lantern.png","sticker"],
["Emoji/589 relieved face.png","sticker"],
["Emoji/590 reminder ribbon.png","sticker"],
["Emoji/591 rescue workers helmet.png","sticker"],
["Emoji/592 restroom.png","sticker"],
["Emoji/593 revolving hearts.png","sticker"],
["Emoji/594 rice ball.png","sticker"],
["Emoji/595 rice cracker.png","sticker"],
["Emoji/596 right arrow.png","sticker"],
["Emoji/597 rightwards hand.png","sticker"],
["Emoji/598 ring.png","sticker"],
["Emoji/599 ring buoy.png","sticker"],
["Emoji/600 ringed planet.png","sticker"],
["Emoji/601 rocket.png","sticker"],
["Emoji/602 roll of paper.png","sticker"],
["Emoji/603 roller coaster.png","sticker"],
["Emoji/604 rolling on the floor laughing.png","sticker"],
["Emoji/605 rose.png","sticker"],
["Emoji/606 round pushpin.png","sticker"],
["Emoji/607 running shirt.png","sticker"],
["Emoji/608 safety vest.png","sticker"],
["Emoji/609 sailboat.png","sticker"],
["Emoji/610 saluting face.png","sticker"],
["Emoji/611 satellite antenna.png","sticker"],
["Emoji/612 school.png","sticker"],
["Emoji/613 scientist light skin tone.png","sticker"],
["Emoji/614 scientist medium dark skin tone.png","sticker"],
["Emoji/615 scientist medium light skin tone.png","sticker"],
["Emoji/616 scissors.png","sticker"],
["Emoji/617 screwdriver.png","sticker"],
["Emoji/618 sewing needle.png","sticker"],
["Emoji/619 shamrock.png","sticker"],
["Emoji/620 sheaf of rice.png","sticker"],
["Emoji/621 shield.png","sticker"],
["Emoji/622 shinto shrine.png","sticker"],
["Emoji/623 shopping cart.png","sticker"],
["Emoji/624 shrimp.png","sticker"],
["Emoji/625 shushing face.png","sticker"],
["Emoji/626 sign of the horns.png","sticker"],
["Emoji/627 skateboard.png","sticker"],
["Emoji/628 skull.png","sticker"],
["Emoji/629 skull and crossbones.png","sticker"],
["Emoji/630 sleeping face.png","sticker"],
["Emoji/631 sleepy face.png","sticker"],
["Emoji/632 slightly smiling face.png","sticker"],
["Emoji/633 smiling cat with heart eyes.png","sticker"],
["Emoji/634 smiling face.png","sticker"],
["Emoji/635 smiling face with halo.png","sticker"],
["Emoji/636 smiling face with heart eyes.png","sticker"],
["Emoji/637 smiling face with hearts.png","sticker"],
["Emoji/638 smiling face with horns.png","sticker"],
["Emoji/639 smiling face with smiling eyes.png","sticker"],
["Emoji/640 smiling face with tear.png","sticker"],
["Emoji/641 smirking face.png","sticker"],
["Emoji/642 snail.png","sticker"],
["Emoji/643 sneezing face.png","sticker"],
["Emoji/644 snowflake.png","sticker"],
["Emoji/645 snowman without snow.png","sticker"],
["Emoji/646 soap.png","sticker"],
["Emoji/647 soccer ball.png","sticker"],
["Emoji/648 sos button.png","sticker"],
["Emoji/649 sparkler.png","sticker"],
["Emoji/650 sparkles.png","sticker"],
["Emoji/651 sparkling heart.png","sticker"],
["Emoji/652 speaker medium volume.png","sticker"],
["Emoji/653 speech balloon.png","sticker"],
["Emoji/654 spiral calendar.png","sticker"],
["Emoji/655 spiral notepad.png","sticker"],
["Emoji/656 sponge.png","sticker"],
["Emoji/657 sport utility vehicle.png","sticker"],
["Emoji/658 squid.png","sticker"],
["Emoji/659 star.png","sticker"],
["Emoji/660 star and crescent.png","sticker"],
["Emoji/661 star of david.png","sticker"],
["Emoji/662 star struck.png","sticker"],
["Emoji/663 statue of liberty.png","sticker"],
["Emoji/664 stop button.png","sticker"],
["Emoji/665 stop sign.png","sticker"],
["Emoji/666 sun behind cloud.png","sticker"],
["Emoji/667 sun with face.png","sticker"],
["Emoji/668 sunflower.png","sticker"],
["Emoji/669 sunrise over mountains.png","sticker"],
["Emoji/670 sweat droplets.png","sticker"],
["Emoji/671 synagogue.png","sticker"],
["Emoji/672 syringe.png","sticker"],
["Emoji/673 tanabata tree.png","sticker"],
["Emoji/674 taxi.png","sticker"],
["Emoji/675 telephone.png","sticker"],
["Emoji/676 telephone receiver.png","sticker"],
["Emoji/677 telescope.png","sticker"],
["Emoji/678 television.png","sticker"],
["Emoji/679 tennis.png","sticker"],
["Emoji/680 test tube.png","sticker"],
["Emoji/681 thermometer.png","sticker"],
["Emoji/682 thinking face.png","sticker"],
["Emoji/683 thread.png","sticker"],
["Emoji/684 three oclock.png","sticker"],
["Emoji/685 ticket.png","sticker"],
["Emoji/686 tiger.png","sticker"],
["Emoji/687 tiger face.png","sticker"],
["Emoji/688 toolbox.png","sticker"],
["Emoji/689 top arrow.png","sticker"],
["Emoji/690 top hat.png","sticker"],
["Emoji/691 tractor.png","sticker"],
["Emoji/692 transgender flag.png","sticker"],
["Emoji/693 triangular flag.png","sticker"],
["Emoji/694 triangular ruler.png","sticker"],
["Emoji/695 trident emblem.png","sticker"],
["Emoji/696 troll.png","sticker"],
["Emoji/697 trophy.png","sticker"],
["Emoji/698 tropical fish.png","sticker"],
["Emoji/699 trumpet.png","sticker"],
["Emoji/700 tulip.png","sticker"],
["Emoji/701 umbrella.png","sticker"],
["Emoji/702 umbrella with rain drops.png","sticker"],
["Emoji/703 unicorn.png","sticker"],
["Emoji/704 up arrow.png","sticker"],
["Emoji/705 up left arrow.png","sticker"],
["Emoji/706 up right arrow.png","sticker"],
["Emoji/707 upside down face.png","sticker"],
["Emoji/708 vertical traffic light.png","sticker"],
["Emoji/709 victory hand.png","sticker"],
["Emoji/710 video game.png","sticker"],
["Emoji/711 videocassette.png","sticker"],
["Emoji/712 volcano.png","sticker"],
["Emoji/713 volleyball.png","sticker"],
["Emoji/714 vulcan salute.png","sticker"],
["Emoji/715 warning.png","sticker"],
["Emoji/716 wastebasket.png","sticker"],
["Emoji/717 water closet.png","sticker"],
["Emoji/718 water wave.png","sticker"],
["Emoji/719 watermelon.png","sticker"],
["Emoji/720 waving hand.png","sticker"],
["Emoji/721 wheelchair symbol.png","sticker"],
["Emoji/722 white circle.png","sticker"],
["Emoji/723 white flag.png","sticker"],
["Emoji/724 white heart.png","sticker"],
["Emoji/725 white large square.png","sticker"],
["Emoji/726 wilted flower.png","sticker"],
["Emoji/727 wind face.png","sticker"],
["Emoji/728 wine glass.png","sticker"],
["Emoji/729 winking face.png","sticker"],
["Emoji/730 winking face with tongue.png","sticker"],
["Emoji/731 woman construction worker light skin tone.png","sticker"],
["Emoji/732 woman dancing.png","sticker"],
["Emoji/733 woman getting massage.png","sticker"],
["Emoji/734 woman in tuxedo light skin tone.png","sticker"],
["Emoji/735 woman in tuxedo medium dark skin tone.png","sticker"],
["Emoji/736 woman in tuxedo medium light skin tone.png","sticker"],
["Emoji/737 woman office worker light skin tone.png","sticker"],
["Emoji/738 woman office worker medium light skin tone.png","sticker"],
["Emoji/739 woman office worker medium skin tone.png","sticker"],
["Emoji/740 woman running.png","sticker"],
["Emoji/741 woman scientist light skin tone.png","sticker"],
["Emoji/742 woman scientist medium dark skin tone.png","sticker"],
["Emoji/743 woman scientist medium light skin tone.png","sticker"],
["Emoji/744 woman student light skin tone.png","sticker"],
["Emoji/745 woman student medium dark skin tone.png","sticker"],
["Emoji/746 woman student medium light skin tone.png","sticker"],
["Emoji/747 woman teacher light skin tone.png","sticker"],
["Emoji/748 woman technologist light skin tone.png","sticker"],
["Emoji/749 woman technologist medium dark skin tone.png","sticker"],
["Emoji/750 woman technologist medium light skin tone.png","sticker"],
["Emoji/751 woozy face.png","sticker"],
["Emoji/752 wrapped gift.png","sticker"],
["Emoji/753 wrench.png","sticker"],
["Emoji/754 x ray.png","sticker"],
["Emoji/755 yarn.png","sticker"],
["Emoji/756 yellow heart.png","sticker"],
["Emoji/757 yin yang.png","sticker"],
["Emoji/758 zany face.png","sticker"],
["Emoji/759 zipper mouth face.png","sticker"],
["Backgrounds/001 Paper 1.jpg","normal"],
["Backgrounds/002 Paper 2.jpg","normal"],
["Backgrounds/003 Paper 3.jpg","normal"],
["Backgrounds/004 Paper 4.jpg","normal"],
["Backgrounds/005 Paper 5.jpg","normal"],
["Backgrounds/006 Paper 6.jpg","normal"],
["Backgrounds/007 Abstract 1.mp4","normal"],
["Backgrounds/008 Abstract 2.mp4","normal"],
["Backgrounds/009 Abstract 3.mp4","normal"],
["Backgrounds/010 Abstract 4.mp4","normal"],
["Backgrounds/011 Abstract 5.mp4","normal"],
["Backgrounds/012 Abstract 6.mp4","normal"],
["Backgrounds/013 Motion 1.mp4","normal"],
["Backgrounds/014 Motion 2.mp4","normal"],
["Backgrounds/015 Motion 3.mp4","normal"],
["Backgrounds/016 Motion 4.mp4","normal"],
["Backgrounds/017 Motion 5.mp4","normal"],
["Backgrounds/018 Motion 6.mp4","normal"],
["Backgrounds/019 Grid 1.png","normal"],
["Backgrounds/020 Grid 2.jpg","normal"],
["Backgrounds/021 Grid 3.jpg","normal"],
["Backgrounds/022 Grid 4.jpg","normal"],
["Backgrounds/023 Grid 5.mp4","normal"],
["Backgrounds/024 Dark 1.mp4","normal"],
["Backgrounds/025 Dark 2.mp4","normal"],
["Backgrounds/026 Dark 3.mp4","normal"],
["Backgrounds/027 Digital 1.mp4","normal"],
["Backgrounds/028 Digital 2.mp4","normal"],
["Backgrounds/029 Digital 3.mp4","normal"],
["Backgrounds/030 Digital 4.mp4","normal"],
["Backgrounds/031 Digital 5.mp4","normal"],
["Backgrounds/032 Digital 6.mp4","normal"],
["Backgrounds/033 Cartoon 1.mp4","normal"],
["Backgrounds/034 Cartoon 4.mp4","normal"],
["Backgrounds/035 Cartoon 5.mp4","normal"],
["Backgrounds/036 Cartoon 6.mp4","normal"],
["Particles/001 Circle 01.png","sticker","Circle 01","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/002 Circle 02.png","sticker","Circle 02","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/003 Circle 03.png","sticker","Circle 03","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/004 Circle 04.png","sticker","Circle 04","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/005 Circle 05.png","sticker","Circle 05","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/006 Dirt 01.png","sticker","Dirt 01","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/007 Dirt 02.png","sticker","Dirt 02","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/008 Dirt 03.png","sticker","Dirt 03","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/009 Fire 01.png","sticker","Fire 01","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/010 Fire 02.png","sticker","Fire 02","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/011 Flame 01.png","sticker","Flame 01","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/012 Flame 02.png","sticker","Flame 02","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/013 Flame 03.png","sticker","Flame 03","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/014 Flame 04.png","sticker","Flame 04","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/015 Flame 05.png","sticker","Flame 05","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/016 Flame 06.png","sticker","Flame 06","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/017 Flare 01.png","sticker","Flare 01","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/018 Light 01.png","sticker","Light 01","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/019 Light 02.png","sticker","Light 02","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/020 Light 03.png","sticker","Light 03","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/021 Magic 01.png","sticker","Magic 01","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/022 Magic 02.png","sticker","Magic 02","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/023 Magic 03.png","sticker","Magic 03","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/024 Magic 04.png","sticker","Magic 04","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/025 Magic 05.png","sticker","Magic 05","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/026 Muzzle 01.png","sticker","Muzzle 01","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/027 Muzzle 02.png","sticker","Muzzle 02","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/028 Muzzle 03.png","sticker","Muzzle 03","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/029 Muzzle 04.png","sticker","Muzzle 04","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/030 Muzzle 05.png","sticker","Muzzle 05","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/031 Flame 05 Rotated.png","sticker","Flame 05 Rotated","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/032 Flame 06 Rotated.png","sticker","Flame 06 Rotated","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/033 Muzzle 01 Rotated.png","sticker","Muzzle 01 Rotated","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/034 Muzzle 02 Rotated.png","sticker","Muzzle 02 Rotated","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/035 Muzzle 03 Rotated.png","sticker","Muzzle 03 Rotated","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/036 Muzzle 04 Rotated.png","sticker","Muzzle 04 Rotated","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/037 Muzzle 05 Rotated.png","sticker","Muzzle 05 Rotated","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/038 Spark 05 Rotated.png","sticker","Spark 05 Rotated","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/039 Spark 06 Rotated.png","sticker","Spark 06 Rotated","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/040 Trace 01 Rotated.png","sticker","Trace 01 Rotated","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/041 Trace 02 Rotated.png","sticker","Trace 02 Rotated","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/042 Trace 03 Rotated.png","sticker","Trace 03 Rotated","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/043 Trace 04 Rotated.png","sticker","Trace 04 Rotated","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/044 Trace 05 Rotated.png","sticker","Trace 05 Rotated","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/045 Trace 06 Rotated.png","sticker","Trace 06 Rotated","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/046 Trace 07 Rotated.png","sticker","Trace 07 Rotated","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/047 Scorch 01.png","sticker","Scorch 01","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/048 Scorch 02.png","sticker","Scorch 02","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/049 Scorch 03.png","sticker","Scorch 03","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/050 Scratch 01.png","sticker","Scratch 01","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/051 Slash 01.png","sticker","Slash 01","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/052 Slash 02.png","sticker","Slash 02","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/053 Slash 03.png","sticker","Slash 03","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/054 Slash 04.png","sticker","Slash 04","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/055 Smoke 01.png","sticker","Smoke 01","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/056 Smoke 02.png","sticker","Smoke 02","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/057 Smoke 03.png","sticker","Smoke 03","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/058 Smoke 04.png","sticker","Smoke 04","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/059 Smoke 05.png","sticker","Smoke 05","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/060 Smoke 06.png","sticker","Smoke 06","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/061 Smoke 07.png","sticker","Smoke 07","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/062 Smoke 08.png","sticker","Smoke 08","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/063 Smoke 09.png","sticker","Smoke 09","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/064 Smoke 10.png","sticker","Smoke 10","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/065 Spark 01.png","sticker","Spark 01","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/066 Spark 02.png","sticker","Spark 02","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/067 Spark 03.png","sticker","Spark 03","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/068 Spark 04.png","sticker","Spark 04","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/069 Spark 05.png","sticker","Spark 05","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/070 Spark 06.png","sticker","Spark 06","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/071 Spark 07.png","sticker","Spark 07","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/072 Star 01.png","sticker","Star 01","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/073 Star 02.png","sticker","Star 02","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/074 Star 03.png","sticker","Star 03","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/075 Star 04.png","sticker","Star 04","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/076 Star 05.png","sticker","Star 05","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/077 Star 06.png","sticker","Star 06","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/078 Star 07.png","sticker","Star 07","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/079 Star 08.png","sticker","Star 08","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/080 Star 09.png","sticker","Star 09","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/081 Symbol 01.png","sticker","Symbol 01","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/082 Symbol 02.png","sticker","Symbol 02","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/083 Trace 01.png","sticker","Trace 01","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/084 Trace 02.png","sticker","Trace 02","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/085 Trace 03.png","sticker","Trace 03","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/086 Trace 04.png","sticker","Trace 04","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/087 Trace 05.png","sticker","Trace 05","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/088 Trace 06.png","sticker","Trace 06","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/089 Trace 07.png","sticker","Trace 07","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/090 Twirl 01.png","sticker","Twirl 01","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/091 Twirl 02.png","sticker","Twirl 02","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/092 Twirl 03.png","sticker","Twirl 03","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/093 Window 01.png","sticker","Window 01","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/094 Window 02.png","sticker","Window 02","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/095 Window 03.png","sticker","Window 03","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Particles/096 Window 04.png","sticker","Window 04","shine smoke flash light spark свет искры overlay vfx оверлей"],
["Light masks/001 Circle A.png","screen","Circle A","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/002 Circle A Noise.png","screen","Circle A Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/003 Circle A Streaks.png","screen","Circle A Streaks","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/004 Circle A Streaks Noise.png","screen","Circle A Streaks Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/005 Circle B.png","screen","Circle B","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/006 Circle B Noise.png","screen","Circle B Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/007 Circle B Streaks.png","screen","Circle B Streaks","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/008 Circle B Streaks Noise.png","screen","Circle B Streaks Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/009 Circle C.png","screen","Circle C","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/010 Circle C Noise.png","screen","Circle C Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/011 Circle C Streaks.png","screen","Circle C Streaks","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/012 Circle C Streaks Noise.png","screen","Circle C Streaks Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/013 Circle D.png","screen","Circle D","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/014 Circle D Noise.png","screen","Circle D Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/015 Circle D Streaks.png","screen","Circle D Streaks","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/016 Circle D Streaks Noise.png","screen","Circle D Streaks Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/017 Circle Rings A.png","screen","Circle Rings A","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/018 Circle Rings A Noise.png","screen","Circle Rings A Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/019 Circle Rings A Streaks.png","screen","Circle Rings A Streaks","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/020 Circle Rings B.png","screen","Circle Rings B","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/021 Circle Rings B Noise.png","screen","Circle Rings B Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/022 Circle Rings B Streaks.png","screen","Circle Rings B Streaks","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/023 Circle Rings C.png","screen","Circle Rings C","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/024 Circle Rings C Noise.png","screen","Circle Rings C Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/025 Circle Rings C Streaks.png","screen","Circle Rings C Streaks","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/026 Circle Rings D.png","screen","Circle Rings D","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/027 Circle Rings D Noise.png","screen","Circle Rings D Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/028 Circle Rings D Streaks.png","screen","Circle Rings D Streaks","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/029 Cone A.png","screen","Cone A","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/030 Cone A Blur.png","screen","Cone A Blur","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/031 Cone A Blur Noise.png","screen","Cone A Blur Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/032 Cone A Noise.png","screen","Cone A Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/033 Cone B.png","screen","Cone B","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/034 Cone B Blur.png","screen","Cone B Blur","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/035 Cone B Blur Noise.png","screen","Cone B Blur Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/036 Cone B Noise.png","screen","Cone B Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/037 Cone C.png","screen","Cone C","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/038 Cone Composed A.png","screen","Cone Composed A","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/039 Cone Composed A Noise.png","screen","Cone Composed A Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/040 Cone Composed B.png","screen","Cone Composed B","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/041 Cone Composed B Noise.png","screen","Cone Composed B Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/042 Cone Composed C.png","screen","Cone Composed C","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/043 Cone Composed C Noise.png","screen","Cone Composed C Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/044 Cone Composed D.png","screen","Cone Composed D","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/045 Cone Composed D Noise.png","screen","Cone Composed D Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/046 Cone Composed E.png","screen","Cone Composed E","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/047 Cone Composed E Noise.png","screen","Cone Composed E Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/048 Cone Composed F.png","screen","Cone Composed F","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/049 Cone Composed F Noise.png","screen","Cone Composed F Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/050 Cone C Blur.png","screen","Cone C Blur","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/051 Cone C Blur Noise.png","screen","Cone C Blur Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/052 Cone C Noise.png","screen","Cone C Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/053 Cone D.png","screen","Cone D","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/054 Cone D Blur.png","screen","Cone D Blur","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/055 Cone D Blur Noise.png","screen","Cone D Blur Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/056 Cone D Noise.png","screen","Cone D Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/057 Cone E.png","screen","Cone E","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/058 Cone E Blur.png","screen","Cone E Blur","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/059 Cone E Blur Noise.png","screen","Cone E Blur Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/060 Cone E Noise.png","screen","Cone E Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/061 Fan A.png","screen","Fan A","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/062 Fan A Blur.png","screen","Fan A Blur","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/063 Fan A Gradient.png","screen","Fan A Gradient","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/064 Fan B.png","screen","Fan B","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/065 Fan B Blur.png","screen","Fan B Blur","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/066 Fan B Gradient.png","screen","Fan B Gradient","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/067 Fan C.png","screen","Fan C","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/068 Fan C Blur.png","screen","Fan C Blur","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/069 Fan C Gradient.png","screen","Fan C Gradient","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/070 Fan D.png","screen","Fan D","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/071 Fan D Blur.png","screen","Fan D Blur","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/072 Fan D Gradient.png","screen","Fan D Gradient","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/073 Foliage Canopy A.png","screen","Foliage Canopy A","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/074 Foliage Canopy A Blur.png","screen","Foliage Canopy A Blur","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/075 Foliage Canopy A Noise.png","screen","Foliage Canopy A Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/076 Foliage Canopy B.png","screen","Foliage Canopy B","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/077 Foliage Canopy B Blur.png","screen","Foliage Canopy B Blur","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/078 Foliage Canopy B Noise.png","screen","Foliage Canopy B Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/079 Foliage Canopy C.png","screen","Foliage Canopy C","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/080 Foliage Canopy C Blur.png","screen","Foliage Canopy C Blur","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/081 Foliage Canopy C Noise.png","screen","Foliage Canopy C Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/082 Foliage Canopy D.png","screen","Foliage Canopy D","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/083 Foliage Canopy D Noise.png","screen","Foliage Canopy D Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/084 Ring A.png","screen","Ring A","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/085 Ring A Noise.png","screen","Ring A Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/086 Ring A Streaks.png","screen","Ring A Streaks","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/087 Ring B.png","screen","Ring B","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/088 Ring B Noise.png","screen","Ring B Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/089 Ring B Streaks.png","screen","Ring B Streaks","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/090 Ring C.png","screen","Ring C","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/091 Ring C Noise.png","screen","Ring C Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/092 Ring C Streaks.png","screen","Ring C Streaks","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/093 Shape A.png","screen","Shape A","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/094 Shape B.png","screen","Shape B","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/095 Shape C.png","screen","Shape C","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/096 Shape D.png","screen","Shape D","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/097 Shape E.png","screen","Shape E","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/098 Shape F.png","screen","Shape F","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/099 Shape G.png","screen","Shape G","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/100 Streaks Composed A.png","screen","Streaks Composed A","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/101 Streaks Composed A Noise.png","screen","Streaks Composed A Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/102 Streaks Composed B.png","screen","Streaks Composed B","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/103 Streaks Composed B Noise.png","screen","Streaks Composed B Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/104 Streaks Composed C.png","screen","Streaks Composed C","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/105 Streaks Composed C Noise.png","screen","Streaks Composed C Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/106 Streaks Composed D.png","screen","Streaks Composed D","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/107 Streaks Composed D Noise.png","screen","Streaks Composed D Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/108 Streaks Composed E.png","screen","Streaks Composed E","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/109 Streaks Composed E Noise.png","screen","Streaks Composed E Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/110 Streaks Composed F.png","screen","Streaks Composed F","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/111 Streaks Composed F Noise.png","screen","Streaks Composed F Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/112 Streaks Composed G.png","screen","Streaks Composed G","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/113 Streaks Composed G Noise.png","screen","Streaks Composed G Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/114 Streaks Composed H.png","screen","Streaks Composed H","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/115 Streaks Composed H Noise.png","screen","Streaks Composed H Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/116 Water Caustics A.png","screen","Water Caustics A","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/117 Water Caustics B.png","screen","Water Caustics B","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/118 Water Caustics C.png","screen","Water Caustics C","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/119 Water Caustics D.png","screen","Water Caustics D","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/120 Window A.png","screen","Window A","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/121 Window A Blur.png","screen","Window A Blur","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/122 Window A Noise.png","screen","Window A Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/123 Window B.png","screen","Window B","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/124 Window B Blur.png","screen","Window B Blur","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/125 Window B Noise.png","screen","Window B Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/126 Window C.png","screen","Window C","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/127 Window C Blur.png","screen","Window C Blur","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/128 Window C Noise.png","screen","Window C Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/129 Window D.png","screen","Window D","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/130 Window D Blur.png","screen","Window D Blur","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/131 Window D Noise.png","screen","Window D Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/132 Window E.png","screen","Window E","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/133 Window E Blur.png","screen","Window E Blur","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/134 Window E Noise.png","screen","Window E Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/135 Window F.png","screen","Window F","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/136 Window F Blur.png","screen","Window F Blur","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/137 Window F Noise.png","screen","Window F Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/138 Window G.png","screen","Window G","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/139 Window G Blur.png","screen","Window G Blur","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/140 Window G Noise.png","screen","Window G Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/141 Window H.png","screen","Window H","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/142 Window H Blur.png","screen","Window H Blur","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/143 Window H Noise.png","screen","Window H Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/144 Window I.png","screen","Window I","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/145 Window I Blur.png","screen","Window I Blur","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/146 Window I Noise.png","screen","Window I Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/147 Window J.png","screen","Window J","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/148 Window J Blur.png","screen","Window J Blur","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/149 Window J Noise.png","screen","Window J Noise","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/150 Window K.png","screen","Window K","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/151 Window K Blur.png","screen","Window K Blur","glow shadow light свет тень overlay vfx оверлей"],
["Light masks/152 Window K Noise.png","screen","Window K Noise","glow shadow light свет тень overlay vfx оверлей"],
["Paint/001 Splat 00.png","sticker","Splat 00","splat ink stain краска overlay vfx оверлей"],
["Paint/002 Splat 01.png","sticker","Splat 01","splat ink stain краска overlay vfx оверлей"],
["Paint/003 Splat 02.png","sticker","Splat 02","splat ink stain краска overlay vfx оверлей"],
["Paint/004 Splat 03.png","sticker","Splat 03","splat ink stain краска overlay vfx оверлей"],
["Paint/005 Splat 04.png","sticker","Splat 04","splat ink stain краска overlay vfx оверлей"],
["Paint/006 Splat 05.png","sticker","Splat 05","splat ink stain краска overlay vfx оверлей"],
["Paint/007 Splat 06.png","sticker","Splat 06","splat ink stain краска overlay vfx оверлей"],
["Paint/008 Splat 07.png","sticker","Splat 07","splat ink stain краска overlay vfx оверлей"],
["Paint/009 Splat 08.png","sticker","Splat 08","splat ink stain краска overlay vfx оверлей"],
["Paint/010 Splat 09.png","sticker","Splat 09","splat ink stain краска overlay vfx оверлей"],
["Paint/011 Splat 10.png","sticker","Splat 10","splat ink stain краска overlay vfx оверлей"],
["Paint/012 Splat 11.png","sticker","Splat 11","splat ink stain краска overlay vfx оверлей"],
["Paint/013 Splat 12.png","sticker","Splat 12","splat ink stain краска overlay vfx оверлей"],
["Paint/014 Splat 13.png","sticker","Splat 13","splat ink stain краска overlay vfx оверлей"],
["Paint/015 Splat 14.png","sticker","Splat 14","splat ink stain краска overlay vfx оверлей"],
["Paint/016 Splat 15.png","sticker","Splat 15","splat ink stain краска overlay vfx оверлей"],
["Paint/017 Splat 16.png","sticker","Splat 16","splat ink stain краска overlay vfx оверлей"],
["Paint/018 Splat 17.png","sticker","Splat 17","splat ink stain краска overlay vfx оверлей"],
["Paint/019 Splat 18.png","sticker","Splat 18","splat ink stain краска overlay vfx оверлей"],
["Paint/020 Splat 19.png","sticker","Splat 19","splat ink stain краска overlay vfx оверлей"],
["Paint/021 Splat 20.png","sticker","Splat 20","splat ink stain краска overlay vfx оверлей"],
["Paint/022 Splat 21.png","sticker","Splat 21","splat ink stain краска overlay vfx оверлей"],
["Paint/023 Splat 22.png","sticker","Splat 22","splat ink stain краска overlay vfx оверлей"],
["Paint/024 Splat 23.png","sticker","Splat 23","splat ink stain краска overlay vfx оверлей"],
["Paint/025 Splat 24.png","sticker","Splat 24","splat ink stain краска overlay vfx оверлей"],
["Paint/026 Splat 25.png","sticker","Splat 25","splat ink stain краска overlay vfx оверлей"],
["Paint/027 Splat 26.png","sticker","Splat 26","splat ink stain краска overlay vfx оверлей"],
["Paint/028 Splat 27.png","sticker","Splat 27","splat ink stain краска overlay vfx оверлей"],
["Paint/029 Splat 28.png","sticker","Splat 28","splat ink stain краска overlay vfx оверлей"],
["Paint/030 Splat 29.png","sticker","Splat 29","splat ink stain краска overlay vfx оверлей"],
["Paint/031 Splat 30.png","sticker","Splat 30","splat ink stain краска overlay vfx оверлей"],
["Paint/032 Splat 31.png","sticker","Splat 31","splat ink stain краска overlay vfx оверлей"],
["Paint/033 Splat 32.png","sticker","Splat 32","splat ink stain краска overlay vfx оверлей"],
["Paint/034 Splat 33.png","sticker","Splat 33","splat ink stain краска overlay vfx оверлей"],
["Paint/035 Splat 34.png","sticker","Splat 34","splat ink stain краска overlay vfx оверлей"],
["Paint/036 Splat 35.png","sticker","Splat 35","splat ink stain краска overlay vfx оверлей"],
["Puffs/001 Black Smoke 00.png","sticker","Black Smoke 00","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/002 Black Smoke 01.png","sticker","Black Smoke 01","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/003 Black Smoke 02.png","sticker","Black Smoke 02","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/004 Black Smoke 03.png","sticker","Black Smoke 03","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/005 Black Smoke 04.png","sticker","Black Smoke 04","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/006 Black Smoke 05.png","sticker","Black Smoke 05","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/007 Black Smoke 06.png","sticker","Black Smoke 06","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/008 Black Smoke 07.png","sticker","Black Smoke 07","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/009 Black Smoke 08.png","sticker","Black Smoke 08","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/010 Black Smoke 09.png","sticker","Black Smoke 09","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/011 Black Smoke 10.png","sticker","Black Smoke 10","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/012 Black Smoke 11.png","sticker","Black Smoke 11","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/013 Black Smoke 12.png","sticker","Black Smoke 12","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/014 Black Smoke 13.png","sticker","Black Smoke 13","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/015 Black Smoke 14.png","sticker","Black Smoke 14","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/016 Black Smoke 15.png","sticker","Black Smoke 15","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/017 Black Smoke 16.png","sticker","Black Smoke 16","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/018 Black Smoke 17.png","sticker","Black Smoke 17","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/019 Black Smoke 18.png","sticker","Black Smoke 18","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/020 Black Smoke 19.png","sticker","Black Smoke 19","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/021 Black Smoke 20.png","sticker","Black Smoke 20","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/022 Black Smoke 21.png","sticker","Black Smoke 21","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/023 Black Smoke 22.png","sticker","Black Smoke 22","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/024 Black Smoke 23.png","sticker","Black Smoke 23","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/025 Black Smoke 24.png","sticker","Black Smoke 24","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/026 Explosion 00.png","sticker","Explosion 00","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/027 Explosion 01.png","sticker","Explosion 01","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/028 Explosion 02.png","sticker","Explosion 02","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/029 Explosion 03.png","sticker","Explosion 03","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/030 Explosion 04.png","sticker","Explosion 04","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/031 Explosion 05.png","sticker","Explosion 05","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/032 Explosion 06.png","sticker","Explosion 06","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/033 Explosion 07.png","sticker","Explosion 07","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/034 Explosion 08.png","sticker","Explosion 08","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/035 Puff Green 00.png","sticker","Puff Green 00","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/036 Puff Green 01.png","sticker","Puff Green 01","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/037 Puff Green 02.png","sticker","Puff Green 02","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/038 Puff Green 03.png","sticker","Puff Green 03","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/039 Puff Green 04.png","sticker","Puff Green 04","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/040 Puff Green 05.png","sticker","Puff Green 05","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/041 Puff Green 06.png","sticker","Puff Green 06","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/042 Puff Green 07.png","sticker","Puff Green 07","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/043 Puff Green 08.png","sticker","Puff Green 08","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/044 Flash 00.png","sticker","Flash 00","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/045 Flash 01.png","sticker","Flash 01","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/046 Flash 02.png","sticker","Flash 02","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/047 Flash 03.png","sticker","Flash 03","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/048 Flash 04.png","sticker","Flash 04","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/049 Flash 05.png","sticker","Flash 05","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/050 Flash 06.png","sticker","Flash 06","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/051 Flash 07.png","sticker","Flash 07","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/052 Flash 08.png","sticker","Flash 08","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/053 White Puff 00.png","sticker","White Puff 00","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/054 White Puff 01.png","sticker","White Puff 01","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/055 White Puff 02.png","sticker","White Puff 02","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/056 White Puff 03.png","sticker","White Puff 03","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/057 White Puff 04.png","sticker","White Puff 04","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/058 White Puff 05.png","sticker","White Puff 05","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/059 White Puff 06.png","sticker","White Puff 06","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/060 White Puff 07.png","sticker","White Puff 07","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/061 White Puff 08.png","sticker","White Puff 08","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/062 White Puff 09.png","sticker","White Puff 09","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/063 White Puff 10.png","sticker","White Puff 10","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/064 White Puff 11.png","sticker","White Puff 11","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/065 White Puff 12.png","sticker","White Puff 12","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/066 White Puff 13.png","sticker","White Puff 13","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/067 White Puff 14.png","sticker","White Puff 14","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/068 White Puff 15.png","sticker","White Puff 15","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/069 White Puff 16.png","sticker","White Puff 16","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/070 White Puff 17.png","sticker","White Puff 17","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/071 White Puff 18.png","sticker","White Puff 18","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/072 White Puff 19.png","sticker","White Puff 19","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/073 White Puff 20.png","sticker","White Puff 20","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/074 White Puff 21.png","sticker","White Puff 21","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/075 White Puff 22.png","sticker","White Puff 22","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/076 White Puff 23.png","sticker","White Puff 23","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Puffs/077 White Puff 24.png","sticker","White Puff 24","smoke explosion flash cartoon дым взрыв overlay vfx оверлей"],
["Hits/001 Footstep Carpet 000.wav","audio","Footstep Carpet 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/002 Footstep Carpet 001.wav","audio","Footstep Carpet 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/003 Footstep Carpet 003.wav","audio","Footstep Carpet 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/004 Footstep Concrete 000.wav","audio","Footstep Concrete 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/005 Footstep Concrete 001.wav","audio","Footstep Concrete 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/006 Footstep Concrete 002.wav","audio","Footstep Concrete 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/007 Footstep Concrete 003.wav","audio","Footstep Concrete 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/008 Footstep Concrete 004.wav","audio","Footstep Concrete 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/009 Footstep Grass 000.wav","audio","Footstep Grass 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/010 Footstep Grass 001.wav","audio","Footstep Grass 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/011 Footstep Grass 002.wav","audio","Footstep Grass 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/012 Footstep Grass 003.wav","audio","Footstep Grass 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/013 Footstep Grass 004.wav","audio","Footstep Grass 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/014 Footstep Snow 000.wav","audio","Footstep Snow 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/015 Footstep Snow 001.wav","audio","Footstep Snow 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/016 Footstep Snow 002.wav","audio","Footstep Snow 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/017 Footstep Snow 003.wav","audio","Footstep Snow 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/018 Footstep Snow 004.wav","audio","Footstep Snow 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/019 Footstep Wood 000.wav","audio","Footstep Wood 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/020 Footstep Wood 001.wav","audio","Footstep Wood 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/021 Footstep Wood 002.wav","audio","Footstep Wood 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/022 Footstep Wood 003.wav","audio","Footstep Wood 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/023 Footstep Wood 004.wav","audio","Footstep Wood 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/024 Impact Bell Heavy 000.wav","audio","Impact Bell Heavy 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/025 Impact Bell Heavy 001.wav","audio","Impact Bell Heavy 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/026 Impact Bell Heavy 002.wav","audio","Impact Bell Heavy 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/027 Impact Bell Heavy 003.wav","audio","Impact Bell Heavy 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/028 Impact Bell Heavy 004.wav","audio","Impact Bell Heavy 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/029 Impact Generic Light 000.wav","audio","Impact Generic Light 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/030 Impact Generic Light 001.wav","audio","Impact Generic Light 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/031 Impact Generic Light 002.wav","audio","Impact Generic Light 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/032 Impact Generic Light 003.wav","audio","Impact Generic Light 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/033 Impact Generic Light 004.wav","audio","Impact Generic Light 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/034 Impact Glass Heavy 000.wav","audio","Impact Glass Heavy 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/035 Impact Glass Heavy 001.wav","audio","Impact Glass Heavy 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/036 Impact Glass Heavy 002.wav","audio","Impact Glass Heavy 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/037 Impact Glass Heavy 003.wav","audio","Impact Glass Heavy 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/038 Impact Glass Heavy 004.wav","audio","Impact Glass Heavy 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/039 Impact Glass Light 000.wav","audio","Impact Glass Light 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/040 Impact Glass Light 001.wav","audio","Impact Glass Light 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/041 Impact Glass Light 002.wav","audio","Impact Glass Light 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/042 Impact Glass Light 003.wav","audio","Impact Glass Light 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/043 Impact Glass Light 004.wav","audio","Impact Glass Light 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/044 Impact Glass Medium 000.wav","audio","Impact Glass Medium 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/045 Impact Glass Medium 001.wav","audio","Impact Glass Medium 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/046 Impact Glass Medium 002.wav","audio","Impact Glass Medium 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/047 Impact Glass Medium 003.wav","audio","Impact Glass Medium 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/048 Impact Glass Medium 004.wav","audio","Impact Glass Medium 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/049 Impact Metal Heavy 000.wav","audio","Impact Metal Heavy 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/050 Impact Metal Heavy 001.wav","audio","Impact Metal Heavy 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/051 Impact Metal Heavy 002.wav","audio","Impact Metal Heavy 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/052 Impact Metal Heavy 003.wav","audio","Impact Metal Heavy 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/053 Impact Metal Heavy 004.wav","audio","Impact Metal Heavy 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/054 Impact Metal Light 000.wav","audio","Impact Metal Light 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/055 Impact Metal Light 001.wav","audio","Impact Metal Light 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/056 Impact Metal Light 002.wav","audio","Impact Metal Light 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/057 Impact Metal Light 003.wav","audio","Impact Metal Light 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/058 Impact Metal Light 004.wav","audio","Impact Metal Light 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/059 Impact Metal Medium 000.wav","audio","Impact Metal Medium 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/060 Impact Metal Medium 001.wav","audio","Impact Metal Medium 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/061 Impact Metal Medium 002.wav","audio","Impact Metal Medium 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/062 Impact Metal Medium 003.wav","audio","Impact Metal Medium 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/063 Impact Metal Medium 004.wav","audio","Impact Metal Medium 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/064 Impact Mining 000.wav","audio","Impact Mining 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/065 Impact Mining 001.wav","audio","Impact Mining 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/066 Impact Mining 002.wav","audio","Impact Mining 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/067 Impact Mining 003.wav","audio","Impact Mining 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/068 Impact Mining 004.wav","audio","Impact Mining 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/069 Impact Plank Medium 000.wav","audio","Impact Plank Medium 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/070 Impact Plank Medium 001.wav","audio","Impact Plank Medium 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/071 Impact Plank Medium 002.wav","audio","Impact Plank Medium 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/072 Impact Plank Medium 003.wav","audio","Impact Plank Medium 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/073 Impact Plank Medium 004.wav","audio","Impact Plank Medium 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/074 Impact Plate Heavy 000.wav","audio","Impact Plate Heavy 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/075 Impact Plate Heavy 001.wav","audio","Impact Plate Heavy 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/076 Impact Plate Heavy 002.wav","audio","Impact Plate Heavy 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/077 Impact Plate Heavy 003.wav","audio","Impact Plate Heavy 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/078 Impact Plate Heavy 004.wav","audio","Impact Plate Heavy 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/079 Impact Plate Light 000.wav","audio","Impact Plate Light 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/080 Impact Plate Light 001.wav","audio","Impact Plate Light 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/081 Impact Plate Light 002.wav","audio","Impact Plate Light 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/082 Impact Plate Light 003.wav","audio","Impact Plate Light 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/083 Impact Plate Light 004.wav","audio","Impact Plate Light 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/084 Impact Plate Medium 000.wav","audio","Impact Plate Medium 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/085 Impact Plate Medium 001.wav","audio","Impact Plate Medium 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/086 Impact Plate Medium 002.wav","audio","Impact Plate Medium 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/087 Impact Plate Medium 003.wav","audio","Impact Plate Medium 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/088 Impact Plate Medium 004.wav","audio","Impact Plate Medium 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/089 Impact Punch Heavy 000.wav","audio","Impact Punch Heavy 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/090 Impact Punch Heavy 001.wav","audio","Impact Punch Heavy 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/091 Impact Punch Heavy 002.wav","audio","Impact Punch Heavy 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/092 Impact Punch Heavy 003.wav","audio","Impact Punch Heavy 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/093 Impact Punch Heavy 004.wav","audio","Impact Punch Heavy 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/094 Impact Punch Medium 000.wav","audio","Impact Punch Medium 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/095 Impact Punch Medium 001.wav","audio","Impact Punch Medium 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/096 Impact Punch Medium 002.wav","audio","Impact Punch Medium 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/097 Impact Punch Medium 003.wav","audio","Impact Punch Medium 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/098 Impact Punch Medium 004.wav","audio","Impact Punch Medium 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/099 Impact Soft Heavy 000.wav","audio","Impact Soft Heavy 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/100 Impact Soft Heavy 001.wav","audio","Impact Soft Heavy 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/101 Impact Soft Heavy 002.wav","audio","Impact Soft Heavy 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/102 Impact Soft Heavy 003.wav","audio","Impact Soft Heavy 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/103 Impact Soft Heavy 004.wav","audio","Impact Soft Heavy 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/104 Impact Soft Medium 000.wav","audio","Impact Soft Medium 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/105 Impact Soft Medium 001.wav","audio","Impact Soft Medium 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/106 Impact Soft Medium 002.wav","audio","Impact Soft Medium 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/107 Impact Soft Medium 003.wav","audio","Impact Soft Medium 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/108 Impact Soft Medium 004.wav","audio","Impact Soft Medium 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/109 Impact Tin Medium 000.wav","audio","Impact Tin Medium 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/110 Impact Tin Medium 001.wav","audio","Impact Tin Medium 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/111 Impact Tin Medium 002.wav","audio","Impact Tin Medium 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/112 Impact Tin Medium 003.wav","audio","Impact Tin Medium 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/113 Impact Tin Medium 004.wav","audio","Impact Tin Medium 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/114 Impact Wood Heavy 000.wav","audio","Impact Wood Heavy 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/115 Impact Wood Heavy 001.wav","audio","Impact Wood Heavy 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/116 Impact Wood Heavy 002.wav","audio","Impact Wood Heavy 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/117 Impact Wood Heavy 003.wav","audio","Impact Wood Heavy 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/118 Impact Wood Heavy 004.wav","audio","Impact Wood Heavy 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/119 Impact Wood Light 000.wav","audio","Impact Wood Light 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/120 Impact Wood Light 001.wav","audio","Impact Wood Light 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/121 Impact Wood Light 002.wav","audio","Impact Wood Light 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/122 Impact Wood Light 003.wav","audio","Impact Wood Light 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/123 Impact Wood Light 004.wav","audio","Impact Wood Light 004","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/124 Impact Wood Medium 000.wav","audio","Impact Wood Medium 000","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/125 Impact Wood Medium 001.wav","audio","Impact Wood Medium 001","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/126 Impact Wood Medium 002.wav","audio","Impact Wood Medium 002","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/127 Impact Wood Medium 003.wav","audio","Impact Wood Medium 003","hit punch wood metal impact удар sfx sound audio звук"],
["Hits/128 Impact Wood Medium 004.wav","audio","Impact Wood Medium 004","hit punch wood metal impact удар sfx sound audio звук"],
["Interface/001 Back 001.wav","audio","Back 001","interface button click меню кнопка sfx sound audio звук"],
["Interface/002 Back 002.wav","audio","Back 002","interface button click меню кнопка sfx sound audio звук"],
["Interface/003 Back 003.wav","audio","Back 003","interface button click меню кнопка sfx sound audio звук"],
["Interface/004 Back 004.wav","audio","Back 004","interface button click меню кнопка sfx sound audio звук"],
["Interface/005 Bong 001.wav","audio","Bong 001","interface button click меню кнопка sfx sound audio звук"],
["Interface/006 Click 001.wav","audio","Click 001","interface button click меню кнопка sfx sound audio звук"],
["Interface/007 Click 002.wav","audio","Click 002","interface button click меню кнопка sfx sound audio звук"],
["Interface/008 Click 003.wav","audio","Click 003","interface button click меню кнопка sfx sound audio звук"],
["Interface/009 Click 004.wav","audio","Click 004","interface button click меню кнопка sfx sound audio звук"],
["Interface/010 Click 005.wav","audio","Click 005","interface button click меню кнопка sfx sound audio звук"],
["Interface/011 Close 001.wav","audio","Close 001","interface button click меню кнопка sfx sound audio звук"],
["Interface/012 Close 002.wav","audio","Close 002","interface button click меню кнопка sfx sound audio звук"],
["Interface/013 Close 003.wav","audio","Close 003","interface button click меню кнопка sfx sound audio звук"],
["Interface/014 Close 004.wav","audio","Close 004","interface button click меню кнопка sfx sound audio звук"],
["Interface/015 Confirmation 001.wav","audio","Confirmation 001","interface button click меню кнопка sfx sound audio звук"],
["Interface/016 Confirmation 002.wav","audio","Confirmation 002","interface button click меню кнопка sfx sound audio звук"],
["Interface/017 Confirmation 003.wav","audio","Confirmation 003","interface button click меню кнопка sfx sound audio звук"],
["Interface/018 Confirmation 004.wav","audio","Confirmation 004","interface button click меню кнопка sfx sound audio звук"],
["Interface/019 Drop 001.wav","audio","Drop 001","interface button click меню кнопка sfx sound audio звук"],
["Interface/020 Drop 002.wav","audio","Drop 002","interface button click меню кнопка sfx sound audio звук"],
["Interface/021 Drop 003.wav","audio","Drop 003","interface button click меню кнопка sfx sound audio звук"],
["Interface/022 Drop 004.wav","audio","Drop 004","interface button click меню кнопка sfx sound audio звук"],
["Interface/023 Error 001.wav","audio","Error 001","interface button click меню кнопка sfx sound audio звук"],
["Interface/024 Error 002.wav","audio","Error 002","interface button click меню кнопка sfx sound audio звук"],
["Interface/025 Error 003.wav","audio","Error 003","interface button click меню кнопка sfx sound audio звук"],
["Interface/026 Error 004.wav","audio","Error 004","interface button click меню кнопка sfx sound audio звук"],
["Interface/027 Error 005.wav","audio","Error 005","interface button click меню кнопка sfx sound audio звук"],
["Interface/028 Error 006.wav","audio","Error 006","interface button click меню кнопка sfx sound audio звук"],
["Interface/029 Error 007.wav","audio","Error 007","interface button click меню кнопка sfx sound audio звук"],
["Interface/030 Error 008.wav","audio","Error 008","interface button click меню кнопка sfx sound audio звук"],
["Interface/031 Glass 001.wav","audio","Glass 001","interface button click меню кнопка sfx sound audio звук"],
["Interface/032 Glass 002.wav","audio","Glass 002","interface button click меню кнопка sfx sound audio звук"],
["Interface/033 Glass 003.wav","audio","Glass 003","interface button click меню кнопка sfx sound audio звук"],
["Interface/034 Glass 004.wav","audio","Glass 004","interface button click меню кнопка sfx sound audio звук"],
["Interface/035 Glass 005.wav","audio","Glass 005","interface button click меню кнопка sfx sound audio звук"],
["Interface/036 Glass 006.wav","audio","Glass 006","interface button click меню кнопка sfx sound audio звук"],
["Interface/037 Glitch 001.wav","audio","Glitch 001","interface button click меню кнопка sfx sound audio звук"],
["Interface/038 Glitch 002.wav","audio","Glitch 002","interface button click меню кнопка sfx sound audio звук"],
["Interface/039 Glitch 003.wav","audio","Glitch 003","interface button click меню кнопка sfx sound audio звук"],
["Interface/040 Glitch 004.wav","audio","Glitch 004","interface button click меню кнопка sfx sound audio звук"],
["Interface/041 Maximize 001.wav","audio","Maximize 001","interface button click меню кнопка sfx sound audio звук"],
["Interface/042 Maximize 002.wav","audio","Maximize 002","interface button click меню кнопка sfx sound audio звук"],
["Interface/043 Maximize 003.wav","audio","Maximize 003","interface button click меню кнопка sfx sound audio звук"],
["Interface/044 Maximize 004.wav","audio","Maximize 004","interface button click меню кнопка sfx sound audio звук"],
["Interface/045 Maximize 005.wav","audio","Maximize 005","interface button click меню кнопка sfx sound audio звук"],
["Interface/046 Maximize 006.wav","audio","Maximize 006","interface button click меню кнопка sfx sound audio звук"],
["Interface/047 Maximize 007.wav","audio","Maximize 007","interface button click меню кнопка sfx sound audio звук"],
["Interface/048 Maximize 008.wav","audio","Maximize 008","interface button click меню кнопка sfx sound audio звук"],
["Interface/049 Maximize 009.wav","audio","Maximize 009","interface button click меню кнопка sfx sound audio звук"],
["Interface/050 Minimize 001.wav","audio","Minimize 001","interface button click меню кнопка sfx sound audio звук"],
["Interface/051 Minimize 002.wav","audio","Minimize 002","interface button click меню кнопка sfx sound audio звук"],
["Interface/052 Minimize 003.wav","audio","Minimize 003","interface button click меню кнопка sfx sound audio звук"],
["Interface/053 Minimize 004.wav","audio","Minimize 004","interface button click меню кнопка sfx sound audio звук"],
["Interface/054 Minimize 005.wav","audio","Minimize 005","interface button click меню кнопка sfx sound audio звук"],
["Interface/055 Minimize 006.wav","audio","Minimize 006","interface button click меню кнопка sfx sound audio звук"],
["Interface/056 Minimize 007.wav","audio","Minimize 007","interface button click меню кнопка sfx sound audio звук"],
["Interface/057 Minimize 008.wav","audio","Minimize 008","interface button click меню кнопка sfx sound audio звук"],
["Interface/058 Minimize 009.wav","audio","Minimize 009","interface button click меню кнопка sfx sound audio звук"],
["Interface/059 Open 001.wav","audio","Open 001","interface button click меню кнопка sfx sound audio звук"],
["Interface/060 Open 002.wav","audio","Open 002","interface button click меню кнопка sfx sound audio звук"],
["Interface/061 Open 003.wav","audio","Open 003","interface button click меню кнопка sfx sound audio звук"],
["Interface/062 Open 004.wav","audio","Open 004","interface button click меню кнопка sfx sound audio звук"],
["Interface/063 Pluck 001.wav","audio","Pluck 001","interface button click меню кнопка sfx sound audio звук"],
["Interface/064 Pluck 002.wav","audio","Pluck 002","interface button click меню кнопка sfx sound audio звук"],
["Interface/065 Question 001.wav","audio","Question 001","interface button click меню кнопка sfx sound audio звук"],
["Interface/066 Question 002.wav","audio","Question 002","interface button click меню кнопка sfx sound audio звук"],
["Interface/067 Question 003.wav","audio","Question 003","interface button click меню кнопка sfx sound audio звук"],
["Interface/068 Question 004.wav","audio","Question 004","interface button click меню кнопка sfx sound audio звук"],
["Interface/069 Scratch 001.wav","audio","Scratch 001","interface button click меню кнопка sfx sound audio звук"],
["Interface/070 Scratch 002.wav","audio","Scratch 002","interface button click меню кнопка sfx sound audio звук"],
["Interface/071 Scratch 003.wav","audio","Scratch 003","interface button click меню кнопка sfx sound audio звук"],
["Interface/072 Scratch 004.wav","audio","Scratch 004","interface button click меню кнопка sfx sound audio звук"],
["Interface/073 Scratch 005.wav","audio","Scratch 005","interface button click меню кнопка sfx sound audio звук"],
["Interface/074 Scroll 001.wav","audio","Scroll 001","interface button click меню кнопка sfx sound audio звук"],
["Interface/075 Scroll 002.wav","audio","Scroll 002","interface button click меню кнопка sfx sound audio звук"],
["Interface/076 Scroll 003.wav","audio","Scroll 003","interface button click меню кнопка sfx sound audio звук"],
["Interface/077 Scroll 004.wav","audio","Scroll 004","interface button click меню кнопка sfx sound audio звук"],
["Interface/078 Scroll 005.wav","audio","Scroll 005","interface button click меню кнопка sfx sound audio звук"],
["Interface/079 Select 001.wav","audio","Select 001","interface button click меню кнопка sfx sound audio звук"],
["Interface/080 Select 002.wav","audio","Select 002","interface button click меню кнопка sfx sound audio звук"],
["Interface/081 Select 003.wav","audio","Select 003","interface button click меню кнопка sfx sound audio звук"],
["Interface/082 Select 004.wav","audio","Select 004","interface button click меню кнопка sfx sound audio звук"],
["Interface/083 Select 005.wav","audio","Select 005","interface button click меню кнопка sfx sound audio звук"],
["Interface/084 Select 006.wav","audio","Select 006","interface button click меню кнопка sfx sound audio звук"],
["Interface/085 Select 007.wav","audio","Select 007","interface button click меню кнопка sfx sound audio звук"],
["Interface/086 Select 008.wav","audio","Select 008","interface button click меню кнопка sfx sound audio звук"],
["Interface/087 Switch 001.wav","audio","Switch 001","interface button click меню кнопка sfx sound audio звук"],
["Interface/088 Switch 002.wav","audio","Switch 002","interface button click меню кнопка sfx sound audio звук"],
["Interface/089 Switch 003.wav","audio","Switch 003","interface button click меню кнопка sfx sound audio звук"],
["Interface/090 Switch 004.wav","audio","Switch 004","interface button click меню кнопка sfx sound audio звук"],
["Interface/091 Switch 005.wav","audio","Switch 005","interface button click меню кнопка sfx sound audio звук"],
["Interface/092 Switch 006.wav","audio","Switch 006","interface button click меню кнопка sfx sound audio звук"],
["Interface/093 Switch 007.wav","audio","Switch 007","interface button click меню кнопка sfx sound audio звук"],
["Interface/094 Tick 001.wav","audio","Tick 001","interface button click меню кнопка sfx sound audio звук"],
["Interface/095 Tick 002.wav","audio","Tick 002","interface button click меню кнопка sfx sound audio звук"],
["Interface/096 Tick 004.wav","audio","Tick 004","interface button click меню кнопка sfx sound audio звук"],
["Interface/097 Toggle 001.wav","audio","Toggle 001","interface button click меню кнопка sfx sound audio звук"],
["Interface/098 Toggle 002.wav","audio","Toggle 002","interface button click меню кнопка sfx sound audio звук"],
["Interface/099 Toggle 003.wav","audio","Toggle 003","interface button click меню кнопка sfx sound audio звук"],
["Interface/100 Toggle 004.wav","audio","Toggle 004","interface button click меню кнопка sfx sound audio звук"],
["Cards and dice/001 Card Fan 1.wav","audio","Card Fan 1","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/002 Card Fan 2.wav","audio","Card Fan 2","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/003 Card Place 1.wav","audio","Card Place 1","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/004 Card Place 2.wav","audio","Card Place 2","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/005 Card Place 3.wav","audio","Card Place 3","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/006 Card Place 4.wav","audio","Card Place 4","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/007 Card Shove 1.wav","audio","Card Shove 1","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/008 Card Shove 2.wav","audio","Card Shove 2","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/009 Card Shove 3.wav","audio","Card Shove 3","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/010 Card Shove 4.wav","audio","Card Shove 4","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/011 Card Shuffle.wav","audio","Card Shuffle","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/012 Card Slide 1.wav","audio","Card Slide 1","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/013 Card Slide 2.wav","audio","Card Slide 2","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/014 Card Slide 3.wav","audio","Card Slide 3","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/015 Card Slide 4.wav","audio","Card Slide 4","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/016 Card Slide 5.wav","audio","Card Slide 5","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/017 Card Slide 6.wav","audio","Card Slide 6","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/018 Card Slide 7.wav","audio","Card Slide 7","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/019 Card Slide 8.wav","audio","Card Slide 8","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/020 Cards Pack Open 1.wav","audio","Cards Pack Open 1","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/021 Cards Pack Open 2.wav","audio","Cards Pack Open 2","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/022 Cards Pack Take Out 1.wav","audio","Cards Pack Take Out 1","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/023 Cards Pack Take Out 2.wav","audio","Cards Pack Take Out 2","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/024 Chip Lay 1.wav","audio","Chip Lay 1","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/025 Chip Lay 2.wav","audio","Chip Lay 2","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/026 Chip Lay 3.wav","audio","Chip Lay 3","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/027 Chips Collide 1.wav","audio","Chips Collide 1","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/028 Chips Collide 2.wav","audio","Chips Collide 2","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/029 Chips Collide 3.wav","audio","Chips Collide 3","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/030 Chips Collide 4.wav","audio","Chips Collide 4","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/031 Chips Handle 1.wav","audio","Chips Handle 1","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/032 Chips Handle 2.wav","audio","Chips Handle 2","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/033 Chips Handle 3.wav","audio","Chips Handle 3","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/034 Chips Handle 4.wav","audio","Chips Handle 4","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/035 Chips Handle 5.wav","audio","Chips Handle 5","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/036 Chips Handle 6.wav","audio","Chips Handle 6","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/037 Chips Stack 1.wav","audio","Chips Stack 1","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/038 Chips Stack 2.wav","audio","Chips Stack 2","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/039 Chips Stack 3.wav","audio","Chips Stack 3","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/040 Chips Stack 4.wav","audio","Chips Stack 4","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/041 Chips Stack 5.wav","audio","Chips Stack 5","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/042 Chips Stack 6.wav","audio","Chips Stack 6","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/043 Dice Grab 1.wav","audio","Dice Grab 1","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/044 Dice Grab 2.wav","audio","Dice Grab 2","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/045 Dice Shake 1.wav","audio","Dice Shake 1","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/046 Dice Shake 2.wav","audio","Dice Shake 2","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/047 Dice Shake 3.wav","audio","Dice Shake 3","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/048 Dice Throw 1.wav","audio","Dice Throw 1","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/049 Dice Throw 2.wav","audio","Dice Throw 2","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/050 Dice Throw 3.wav","audio","Dice Throw 3","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/051 Die Throw 1.wav","audio","Die Throw 1","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/052 Die Throw 2.wav","audio","Die Throw 2","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/053 Die Throw 3.wav","audio","Die Throw 3","prize card money shuffle фишки деньги sfx sound audio звук"],
["Cards and dice/054 Die Throw 4.wav","audio","Die Throw 4","prize card money shuffle фишки деньги sfx sound audio звук"],
["Digital/001 High Down.wav","audio","High Down","game power laser sound эффект sfx sound audio звук"],
["Digital/002 High Up.wav","audio","High Up","game power laser sound эффект sfx sound audio звук"],
["Digital/003 Laser 1.wav","audio","Laser 1","game power laser sound эффект sfx sound audio звук"],
["Digital/004 Laser 2.wav","audio","Laser 2","game power laser sound эффект sfx sound audio звук"],
["Digital/005 Laser 3.wav","audio","Laser 3","game power laser sound эффект sfx sound audio звук"],
["Digital/006 Laser 4.wav","audio","Laser 4","game power laser sound эффект sfx sound audio звук"],
["Digital/007 Laser 5.wav","audio","Laser 5","game power laser sound эффект sfx sound audio звук"],
["Digital/008 Laser 6.wav","audio","Laser 6","game power laser sound эффект sfx sound audio звук"],
["Digital/009 Laser 7.wav","audio","Laser 7","game power laser sound эффект sfx sound audio звук"],
["Digital/010 Laser 8.wav","audio","Laser 8","game power laser sound эффект sfx sound audio звук"],
["Digital/011 Laser 9.wav","audio","Laser 9","game power laser sound эффект sfx sound audio звук"],
["Digital/012 Low Down.wav","audio","Low Down","game power laser sound эффект sfx sound audio звук"],
["Digital/013 Low Random.wav","audio","Low Random","game power laser sound эффект sfx sound audio звук"],
["Digital/014 Low Three Tone.wav","audio","Low Three Tone","game power laser sound эффект sfx sound audio звук"],
["Digital/015 Pep Sound 1.wav","audio","Pep Sound 1","game power laser sound эффект sfx sound audio звук"],
["Digital/016 Pep Sound 2.wav","audio","Pep Sound 2","game power laser sound эффект sfx sound audio звук"],
["Digital/017 Pep Sound 3.wav","audio","Pep Sound 3","game power laser sound эффект sfx sound audio звук"],
["Digital/018 Pep Sound 4.wav","audio","Pep Sound 4","game power laser sound эффект sfx sound audio звук"],
["Digital/019 Pep Sound 5.wav","audio","Pep Sound 5","game power laser sound эффект sfx sound audio звук"],
["Digital/020 Phase Jump 1.wav","audio","Phase Jump 1","game power laser sound эффект sfx sound audio звук"],
["Digital/021 Phase Jump 2.wav","audio","Phase Jump 2","game power laser sound эффект sfx sound audio звук"],
["Digital/022 Phase Jump 3.wav","audio","Phase Jump 3","game power laser sound эффект sfx sound audio звук"],
["Digital/023 Phase Jump 4.wav","audio","Phase Jump 4","game power laser sound эффект sfx sound audio звук"],
["Digital/024 Phase Jump 5.wav","audio","Phase Jump 5","game power laser sound эффект sfx sound audio звук"],
["Digital/025 Phaser Down 1.wav","audio","Phaser Down 1","game power laser sound эффект sfx sound audio звук"],
["Digital/026 Phaser Down 2.wav","audio","Phaser Down 2","game power laser sound эффект sfx sound audio звук"],
["Digital/027 Phaser Down 3.wav","audio","Phaser Down 3","game power laser sound эффект sfx sound audio звук"],
["Digital/028 Phaser Up 1.wav","audio","Phaser Up 1","game power laser sound эффект sfx sound audio звук"],
["Digital/029 Phaser Up 2.wav","audio","Phaser Up 2","game power laser sound эффект sfx sound audio звук"],
["Digital/030 Phaser Up 3.wav","audio","Phaser Up 3","game power laser sound эффект sfx sound audio звук"],
["Digital/031 Phaser Up 4.wav","audio","Phaser Up 4","game power laser sound эффект sfx sound audio звук"],
["Digital/032 Phaser Up 5.wav","audio","Phaser Up 5","game power laser sound эффект sfx sound audio звук"],
["Digital/033 Phaser Up 6.wav","audio","Phaser Up 6","game power laser sound эффект sfx sound audio звук"],
["Digital/034 Phaser Up 7.wav","audio","Phaser Up 7","game power laser sound эффект sfx sound audio звук"],
["Digital/035 Power Up 1.wav","audio","Power Up 1","game power laser sound эффект sfx sound audio звук"],
["Digital/036 Power Up 10.wav","audio","Power Up 10","game power laser sound эффект sfx sound audio звук"],
["Digital/037 Power Up 11.wav","audio","Power Up 11","game power laser sound эффект sfx sound audio звук"],
["Digital/038 Power Up 12.wav","audio","Power Up 12","game power laser sound эффект sfx sound audio звук"],
["Digital/039 Power Up 2.wav","audio","Power Up 2","game power laser sound эффект sfx sound audio звук"],
["Digital/040 Power Up 3.wav","audio","Power Up 3","game power laser sound эффект sfx sound audio звук"],
["Digital/041 Power Up 4.wav","audio","Power Up 4","game power laser sound эффект sfx sound audio звук"],
["Digital/042 Power Up 5.wav","audio","Power Up 5","game power laser sound эффект sfx sound audio звук"],
["Digital/043 Power Up 6.wav","audio","Power Up 6","game power laser sound эффект sfx sound audio звук"],
["Digital/044 Power Up 7.wav","audio","Power Up 7","game power laser sound эффект sfx sound audio звук"],
["Digital/045 Power Up 8.wav","audio","Power Up 8","game power laser sound эффект sfx sound audio звук"],
["Digital/046 Power Up 9.wav","audio","Power Up 9","game power laser sound эффект sfx sound audio звук"],
["Digital/047 Space Trash 1.wav","audio","Space Trash 1","game power laser sound эффект sfx sound audio звук"],
["Digital/048 Space Trash 2.wav","audio","Space Trash 2","game power laser sound эффект sfx sound audio звук"],
["Digital/049 Space Trash 3.wav","audio","Space Trash 3","game power laser sound эффект sfx sound audio звук"],
["Digital/050 Space Trash 4.wav","audio","Space Trash 4","game power laser sound эффект sfx sound audio звук"],
["Digital/051 Space Trash 5.wav","audio","Space Trash 5","game power laser sound эффект sfx sound audio звук"],
["Digital/052 Three Tone 1.wav","audio","Three Tone 1","game power laser sound эффект sfx sound audio звук"],
["Digital/053 Three Tone 2.wav","audio","Three Tone 2","game power laser sound эффект sfx sound audio звук"],
["Digital/054 Tone 1.wav","audio","Tone 1","game power laser sound эффект sfx sound audio звук"],
["Digital/055 Two Tone 1.wav","audio","Two Tone 1","game power laser sound эффект sfx sound audio звук"],
["Digital/056 Two Tone 2.wav","audio","Two Tone 2","game power laser sound эффект sfx sound audio звук"],
["Digital/057 Zap 1.wav","audio","Zap 1","game power laser sound эффект sfx sound audio звук"],
["Digital/058 Zap 2.wav","audio","Zap 2","game power laser sound эффект sfx sound audio звук"],
["Digital/059 Zap Three Tone Down.wav","audio","Zap Three Tone Down","game power laser sound эффект sfx sound audio звук"],
["Digital/060 Zap Three Tone Up.wav","audio","Zap Three Tone Up","game power laser sound эффект sfx sound audio звук"],
["Digital/061 Zap Two Tone.wav","audio","Zap Two Tone","game power laser sound эффект sfx sound audio звук"],
["Digital/062 Zap Two Tone 2.wav","audio","Zap Two Tone 2","game power laser sound эффект sfx sound audio звук"],
["Clicks/001 Click 1.wav","audio","Click 1","switch button tap click клик sfx sound audio звук"],
["Clicks/002 Click 2.wav","audio","Click 2","switch button tap click клик sfx sound audio звук"],
["Clicks/003 Click 3.wav","audio","Click 3","switch button tap click клик sfx sound audio звук"],
["Clicks/004 Click 4.wav","audio","Click 4","switch button tap click клик sfx sound audio звук"],
["Clicks/005 Click 5.wav","audio","Click 5","switch button tap click клик sfx sound audio звук"],
["Clicks/006 Mouseclick 1.wav","audio","Mouseclick 1","switch button tap click клик sfx sound audio звук"],
["Clicks/007 Mouserelease 1.wav","audio","Mouserelease 1","switch button tap click клик sfx sound audio звук"],
["Clicks/008 Rollover 1.wav","audio","Rollover 1","switch button tap click клик sfx sound audio звук"],
["Clicks/009 Rollover 2.wav","audio","Rollover 2","switch button tap click клик sfx sound audio звук"],
["Clicks/010 Rollover 3.wav","audio","Rollover 3","switch button tap click клик sfx sound audio звук"],
["Clicks/011 Rollover 4.wav","audio","Rollover 4","switch button tap click клик sfx sound audio звук"],
["Clicks/012 Rollover 5.wav","audio","Rollover 5","switch button tap click клик sfx sound audio звук"],
["Clicks/013 Rollover 6.wav","audio","Rollover 6","switch button tap click клик sfx sound audio звук"],
["Clicks/014 Switch 1.wav","audio","Switch 1","switch button tap click клик sfx sound audio звук"],
["Clicks/015 Switch 10.wav","audio","Switch 10","switch button tap click клик sfx sound audio звук"],
["Clicks/016 Switch 11.wav","audio","Switch 11","switch button tap click клик sfx sound audio звук"],
["Clicks/017 Switch 12.wav","audio","Switch 12","switch button tap click клик sfx sound audio звук"],
["Clicks/018 Switch 13.wav","audio","Switch 13","switch button tap click клик sfx sound audio звук"],
["Clicks/019 Switch 14.wav","audio","Switch 14","switch button tap click клик sfx sound audio звук"],
["Clicks/020 Switch 15.wav","audio","Switch 15","switch button tap click клик sfx sound audio звук"],
["Clicks/021 Switch 16.wav","audio","Switch 16","switch button tap click клик sfx sound audio звук"],
["Clicks/022 Switch 17.wav","audio","Switch 17","switch button tap click клик sfx sound audio звук"],
["Clicks/023 Switch 18.wav","audio","Switch 18","switch button tap click клик sfx sound audio звук"],
["Clicks/024 Switch 19.wav","audio","Switch 19","switch button tap click клик sfx sound audio звук"],
["Clicks/025 Switch 2.wav","audio","Switch 2","switch button tap click клик sfx sound audio звук"],
["Clicks/026 Switch 20.wav","audio","Switch 20","switch button tap click клик sfx sound audio звук"],
["Clicks/027 Switch 21.wav","audio","Switch 21","switch button tap click клик sfx sound audio звук"],
["Clicks/028 Switch 22.wav","audio","Switch 22","switch button tap click клик sfx sound audio звук"],
["Clicks/029 Switch 23.wav","audio","Switch 23","switch button tap click клик sfx sound audio звук"],
["Clicks/030 Switch 24.wav","audio","Switch 24","switch button tap click клик sfx sound audio звук"],
["Clicks/031 Switch 25.wav","audio","Switch 25","switch button tap click клик sfx sound audio звук"],
["Clicks/032 Switch 26.wav","audio","Switch 26","switch button tap click клик sfx sound audio звук"],
["Clicks/033 Switch 27.wav","audio","Switch 27","switch button tap click клик sfx sound audio звук"],
["Clicks/034 Switch 28.wav","audio","Switch 28","switch button tap click клик sfx sound audio звук"],
["Clicks/035 Switch 29.wav","audio","Switch 29","switch button tap click клик sfx sound audio звук"],
["Clicks/036 Switch 3.wav","audio","Switch 3","switch button tap click клик sfx sound audio звук"],
["Clicks/037 Switch 30.wav","audio","Switch 30","switch button tap click клик sfx sound audio звук"],
["Clicks/038 Switch 31.wav","audio","Switch 31","switch button tap click клик sfx sound audio звук"],
["Clicks/039 Switch 32.wav","audio","Switch 32","switch button tap click клик sfx sound audio звук"],
["Clicks/040 Switch 33.wav","audio","Switch 33","switch button tap click клик sfx sound audio звук"],
["Clicks/041 Switch 34.wav","audio","Switch 34","switch button tap click клик sfx sound audio звук"],
["Clicks/042 Switch 35.wav","audio","Switch 35","switch button tap click клик sfx sound audio звук"],
["Clicks/043 Switch 36.wav","audio","Switch 36","switch button tap click клик sfx sound audio звук"],
["Clicks/044 Switch 37.wav","audio","Switch 37","switch button tap click клик sfx sound audio звук"],
["Clicks/045 Switch 38.wav","audio","Switch 38","switch button tap click клик sfx sound audio звук"],
["Clicks/046 Switch 4.wav","audio","Switch 4","switch button tap click клик sfx sound audio звук"],
["Clicks/047 Switch 5.wav","audio","Switch 5","switch button tap click клик sfx sound audio звук"],
["Clicks/048 Switch 6.wav","audio","Switch 6","switch button tap click клик sfx sound audio звук"],
["Clicks/049 Switch 7.wav","audio","Switch 7","switch button tap click клик sfx sound audio звук"],
["Clicks/050 Switch 8.wav","audio","Switch 8","switch button tap click клик sfx sound audio звук"],
["Clicks/051 Switch 9.wav","audio","Switch 9","switch button tap click клик sfx sound audio звук"],
["Jingles/001 Jingles NES 00.wav","audio","Jingles NES 00","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/002 Jingles NES 01.wav","audio","Jingles NES 01","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/003 Jingles NES 02.wav","audio","Jingles NES 02","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/004 Jingles NES 03.wav","audio","Jingles NES 03","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/005 Jingles NES 04.wav","audio","Jingles NES 04","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/006 Jingles NES 05.wav","audio","Jingles NES 05","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/007 Jingles NES 06.wav","audio","Jingles NES 06","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/008 Jingles NES 07.wav","audio","Jingles NES 07","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/009 Jingles NES 08.wav","audio","Jingles NES 08","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/010 Jingles NES 09.wav","audio","Jingles NES 09","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/011 Jingles NES 10.wav","audio","Jingles NES 10","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/012 Jingles NES 11.wav","audio","Jingles NES 11","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/013 Jingles NES 12.wav","audio","Jingles NES 12","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/014 Jingles NES 13.wav","audio","Jingles NES 13","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/015 Jingles NES 14.wav","audio","Jingles NES 14","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/016 Jingles NES 15.wav","audio","Jingles NES 15","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/017 Jingles NES 16.wav","audio","Jingles NES 16","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/018 Jingles HIT 00.wav","audio","Jingles HIT 00","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/019 Jingles HIT 01.wav","audio","Jingles HIT 01","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/020 Jingles HIT 02.wav","audio","Jingles HIT 02","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/021 Jingles HIT 03.wav","audio","Jingles HIT 03","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/022 Jingles HIT 04.wav","audio","Jingles HIT 04","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/023 Jingles HIT 05.wav","audio","Jingles HIT 05","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/024 Jingles HIT 06.wav","audio","Jingles HIT 06","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/025 Jingles HIT 07.wav","audio","Jingles HIT 07","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/026 Jingles HIT 08.wav","audio","Jingles HIT 08","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/027 Jingles HIT 09.wav","audio","Jingles HIT 09","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/028 Jingles HIT 10.wav","audio","Jingles HIT 10","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/029 Jingles HIT 11.wav","audio","Jingles HIT 11","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/030 Jingles HIT 12.wav","audio","Jingles HIT 12","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/031 Jingles HIT 13.wav","audio","Jingles HIT 13","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/032 Jingles HIT 14.wav","audio","Jingles HIT 14","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/033 Jingles HIT 15.wav","audio","Jingles HIT 15","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/034 Jingles HIT 16.wav","audio","Jingles HIT 16","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/035 Jingles PIZZI 00.wav","audio","Jingles PIZZI 00","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/036 Jingles PIZZI 01.wav","audio","Jingles PIZZI 01","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/037 Jingles PIZZI 02.wav","audio","Jingles PIZZI 02","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/038 Jingles PIZZI 03.wav","audio","Jingles PIZZI 03","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/039 Jingles PIZZI 04.wav","audio","Jingles PIZZI 04","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/040 Jingles PIZZI 05.wav","audio","Jingles PIZZI 05","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/041 Jingles PIZZI 06.wav","audio","Jingles PIZZI 06","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/042 Jingles PIZZI 07.wav","audio","Jingles PIZZI 07","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/043 Jingles PIZZI 08.wav","audio","Jingles PIZZI 08","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/044 Jingles PIZZI 09.wav","audio","Jingles PIZZI 09","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/045 Jingles PIZZI 10.wav","audio","Jingles PIZZI 10","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/046 Jingles PIZZI 11.wav","audio","Jingles PIZZI 11","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/047 Jingles PIZZI 12.wav","audio","Jingles PIZZI 12","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/048 Jingles PIZZI 13.wav","audio","Jingles PIZZI 13","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/049 Jingles PIZZI 14.wav","audio","Jingles PIZZI 14","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/050 Jingles PIZZI 15.wav","audio","Jingles PIZZI 15","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/051 Jingles PIZZI 16.wav","audio","Jingles PIZZI 16","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/052 Jingles SAX 00.wav","audio","Jingles SAX 00","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/053 Jingles SAX 01.wav","audio","Jingles SAX 01","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/054 Jingles SAX 02.wav","audio","Jingles SAX 02","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/055 Jingles SAX 03.wav","audio","Jingles SAX 03","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/056 Jingles SAX 04.wav","audio","Jingles SAX 04","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/057 Jingles SAX 05.wav","audio","Jingles SAX 05","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/058 Jingles SAX 06.wav","audio","Jingles SAX 06","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/059 Jingles SAX 07.wav","audio","Jingles SAX 07","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/060 Jingles SAX 08.wav","audio","Jingles SAX 08","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/061 Jingles SAX 09.wav","audio","Jingles SAX 09","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/062 Jingles SAX 10.wav","audio","Jingles SAX 10","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/063 Jingles SAX 11.wav","audio","Jingles SAX 11","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/064 Jingles SAX 12.wav","audio","Jingles SAX 12","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/065 Jingles SAX 13.wav","audio","Jingles SAX 13","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/066 Jingles SAX 14.wav","audio","Jingles SAX 14","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/067 Jingles SAX 15.wav","audio","Jingles SAX 15","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/068 Jingles SAX 16.wav","audio","Jingles SAX 16","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/069 Jingles STEEL 00.wav","audio","Jingles STEEL 00","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/070 Jingles STEEL 01.wav","audio","Jingles STEEL 01","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/071 Jingles STEEL 02.wav","audio","Jingles STEEL 02","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/072 Jingles STEEL 03.wav","audio","Jingles STEEL 03","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/073 Jingles STEEL 04.wav","audio","Jingles STEEL 04","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/074 Jingles STEEL 05.wav","audio","Jingles STEEL 05","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/075 Jingles STEEL 06.wav","audio","Jingles STEEL 06","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/076 Jingles STEEL 07.wav","audio","Jingles STEEL 07","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/077 Jingles STEEL 08.wav","audio","Jingles STEEL 08","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/078 Jingles STEEL 09.wav","audio","Jingles STEEL 09","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/079 Jingles STEEL 10.wav","audio","Jingles STEEL 10","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/080 Jingles STEEL 11.wav","audio","Jingles STEEL 11","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/081 Jingles STEEL 12.wav","audio","Jingles STEEL 12","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/082 Jingles STEEL 13.wav","audio","Jingles STEEL 13","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/083 Jingles STEEL 14.wav","audio","Jingles STEEL 14","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/084 Jingles STEEL 15.wav","audio","Jingles STEEL 15","win lose music cue intro level result фанфары sfx sound audio звук"],
["Jingles/085 Jingles STEEL 16.wav","audio","Jingles STEEL 16","win lose music cue intro level result фанфары sfx sound audio звук"],
["Foley/001 Belt Handle 1.wav","audio","Belt Handle 1","foley object предметы sfx sound audio звук"],
["Foley/002 Belt Handle 2.wav","audio","Belt Handle 2","foley object предметы sfx sound audio звук"],
["Foley/003 Book Close.wav","audio","Book Close","foley object предметы sfx sound audio звук"],
["Foley/004 Book Flip 1.wav","audio","Book Flip 1","foley object предметы sfx sound audio звук"],
["Foley/005 Book Flip 2.wav","audio","Book Flip 2","foley object предметы sfx sound audio звук"],
["Foley/006 Book Flip 3.wav","audio","Book Flip 3","foley object предметы sfx sound audio звук"],
["Foley/007 Book Open.wav","audio","Book Open","foley object предметы sfx sound audio звук"],
["Foley/008 Book Place 1.wav","audio","Book Place 1","foley object предметы sfx sound audio звук"],
["Foley/009 Book Place 2.wav","audio","Book Place 2","foley object предметы sfx sound audio звук"],
["Foley/010 Book Place 3.wav","audio","Book Place 3","foley object предметы sfx sound audio звук"],
["Foley/011 Chop.wav","audio","Chop","foley object предметы sfx sound audio звук"],
["Foley/012 Cloth 1.wav","audio","Cloth 1","foley object предметы sfx sound audio звук"],
["Foley/013 Cloth 2.wav","audio","Cloth 2","foley object предметы sfx sound audio звук"],
["Foley/014 Cloth 3.wav","audio","Cloth 3","foley object предметы sfx sound audio звук"],
["Foley/015 Cloth 4.wav","audio","Cloth 4","foley object предметы sfx sound audio звук"],
["Foley/016 Cloth Belt.wav","audio","Cloth Belt","foley object предметы sfx sound audio звук"],
["Foley/017 Cloth Belt 2.wav","audio","Cloth Belt 2","foley object предметы sfx sound audio звук"],
["Foley/018 Creak 1.wav","audio","Creak 1","foley object предметы sfx sound audio звук"],
["Foley/019 Creak 2.wav","audio","Creak 2","foley object предметы sfx sound audio звук"],
["Foley/020 Creak 3.wav","audio","Creak 3","foley object предметы sfx sound audio звук"],
["Foley/021 Door Close 1.wav","audio","Door Close 1","foley object предметы sfx sound audio звук"],
["Foley/022 Door Close 2.wav","audio","Door Close 2","foley object предметы sfx sound audio звук"],
["Foley/023 Door Close 3.wav","audio","Door Close 3","foley object предметы sfx sound audio звук"],
["Foley/024 Door Close 4.wav","audio","Door Close 4","foley object предметы sfx sound audio звук"],
["Foley/025 Door Open 1.wav","audio","Door Open 1","foley object предметы sfx sound audio звук"],
["Foley/026 Door Open 2.wav","audio","Door Open 2","foley object предметы sfx sound audio звук"],
["Foley/027 Draw Knife 1.wav","audio","Draw Knife 1","foley object предметы sfx sound audio звук"],
["Foley/028 Draw Knife 2.wav","audio","Draw Knife 2","foley object предметы sfx sound audio звук"],
["Foley/029 Draw Knife 3.wav","audio","Draw Knife 3","foley object предметы sfx sound audio звук"],
["Foley/030 Drop Leather.wav","audio","Drop Leather","foley object предметы sfx sound audio звук"],
["Foley/031 Footstep 00.wav","audio","Footstep 00","foley object предметы sfx sound audio звук"],
["Foley/032 Footstep 01.wav","audio","Footstep 01","foley object предметы sfx sound audio звук"],
["Foley/033 Footstep 02.wav","audio","Footstep 02","foley object предметы sfx sound audio звук"],
["Foley/034 Footstep 03.wav","audio","Footstep 03","foley object предметы sfx sound audio звук"],
["Foley/035 Footstep 04.wav","audio","Footstep 04","foley object предметы sfx sound audio звук"],
["Foley/036 Footstep 05.wav","audio","Footstep 05","foley object предметы sfx sound audio звук"],
["Foley/037 Footstep 06.wav","audio","Footstep 06","foley object предметы sfx sound audio звук"],
["Foley/038 Footstep 07.wav","audio","Footstep 07","foley object предметы sfx sound audio звук"],
["Foley/039 Footstep 08.wav","audio","Footstep 08","foley object предметы sfx sound audio звук"],
["Foley/040 Footstep 09.wav","audio","Footstep 09","foley object предметы sfx sound audio звук"],
["Foley/041 Handle Coins.wav","audio","Handle Coins","foley object предметы sfx sound audio звук"],
["Foley/042 Handle Coins 2.wav","audio","Handle Coins 2","foley object предметы sfx sound audio звук"],
["Foley/043 Handle Small Leather.wav","audio","Handle Small Leather","foley object предметы sfx sound audio звук"],
["Foley/044 Handle Small Leather 2.wav","audio","Handle Small Leather 2","foley object предметы sfx sound audio звук"],
["Foley/045 Knife Slice.wav","audio","Knife Slice","foley object предметы sfx sound audio звук"],
["Foley/046 Knife Slice 2.wav","audio","Knife Slice 2","foley object предметы sfx sound audio звук"],
["Foley/047 Metal Click.wav","audio","Metal Click","foley object предметы sfx sound audio звук"],
["Foley/048 Metal Latch.wav","audio","Metal Latch","foley object предметы sfx sound audio звук"],
["Foley/049 Metal Pot 1.wav","audio","Metal Pot 1","foley object предметы sfx sound audio звук"],
["Foley/050 Metal Pot 2.wav","audio","Metal Pot 2","foley object предметы sfx sound audio звук"],
["Foley/051 Metal Pot 3.wav","audio","Metal Pot 3","foley object предметы sfx sound audio звук"],
["Sci-fi/001 Computer Noise 000.wav","audio","Computer Noise 000","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/002 Computer Noise 001.wav","audio","Computer Noise 001","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/003 Computer Noise 002.wav","audio","Computer Noise 002","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/004 Computer Noise 003.wav","audio","Computer Noise 003","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/005 Door Close 000.wav","audio","Door Close 000","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/006 Door Close 001.wav","audio","Door Close 001","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/007 Door Close 002.wav","audio","Door Close 002","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/008 Door Open 000.wav","audio","Door Open 000","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/009 Door Open 001.wav","audio","Door Open 001","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/010 Door Open 002.wav","audio","Door Open 002","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/011 Engine Circular 000.wav","audio","Engine Circular 000","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/012 Engine Circular 001.wav","audio","Engine Circular 001","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/013 Engine Circular 002.wav","audio","Engine Circular 002","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/014 Engine Circular 003.wav","audio","Engine Circular 003","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/015 Engine Circular 004.wav","audio","Engine Circular 004","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/016 Explosion Crunch 000.wav","audio","Explosion Crunch 000","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/017 Explosion Crunch 001.wav","audio","Explosion Crunch 001","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/018 Explosion Crunch 002.wav","audio","Explosion Crunch 002","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/019 Explosion Crunch 003.wav","audio","Explosion Crunch 003","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/020 Explosion Crunch 004.wav","audio","Explosion Crunch 004","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/021 Force Field 000.wav","audio","Force Field 000","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/022 Force Field 001.wav","audio","Force Field 001","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/023 Force Field 002.wav","audio","Force Field 002","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/024 Force Field 003.wav","audio","Force Field 003","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/025 Force Field 004.wav","audio","Force Field 004","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/026 Impact Metal 000.wav","audio","Impact Metal 000","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/027 Impact Metal 001.wav","audio","Impact Metal 001","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/028 Impact Metal 002.wav","audio","Impact Metal 002","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/029 Impact Metal 003.wav","audio","Impact Metal 003","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/030 Impact Metal 004.wav","audio","Impact Metal 004","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/031 Laser Large 000.wav","audio","Laser Large 000","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/032 Laser Large 001.wav","audio","Laser Large 001","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/033 Laser Large 002.wav","audio","Laser Large 002","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/034 Laser Large 003.wav","audio","Laser Large 003","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/035 Laser Large 004.wav","audio","Laser Large 004","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/036 Laser Retro 000.wav","audio","Laser Retro 000","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/037 Laser Retro 001.wav","audio","Laser Retro 001","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/038 Laser Retro 002.wav","audio","Laser Retro 002","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/039 Laser Retro 003.wav","audio","Laser Retro 003","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/040 Laser Retro 004.wav","audio","Laser Retro 004","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/041 Laser Small 000.wav","audio","Laser Small 000","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/042 Laser Small 001.wav","audio","Laser Small 001","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/043 Laser Small 002.wav","audio","Laser Small 002","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/044 Laser Small 003.wav","audio","Laser Small 003","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/045 Laser Small 004.wav","audio","Laser Small 004","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/046 Low Frequency Explosion 000.wav","audio","Low Frequency Explosion 000","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/047 Low Frequency Explosion 001.wav","audio","Low Frequency Explosion 001","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/048 Slime 000.wav","audio","Slime 000","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/049 Slime 001.wav","audio","Slime 001","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/050 Space Engine Large 000.wav","audio","Space Engine Large 000","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/051 Space Engine Large 001.wav","audio","Space Engine Large 001","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/052 Space Engine Large 002.wav","audio","Space Engine Large 002","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/053 Space Engine Large 003.wav","audio","Space Engine Large 003","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/054 Space Engine Large 004.wav","audio","Space Engine Large 004","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/055 Space Engine Low 000.wav","audio","Space Engine Low 000","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/056 Space Engine Low 001.wav","audio","Space Engine Low 001","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/057 Space Engine Low 002.wav","audio","Space Engine Low 002","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/058 Space Engine Low 003.wav","audio","Space Engine Low 003","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/059 Space Engine Low 004.wav","audio","Space Engine Low 004","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/060 Space Engine Small 000.wav","audio","Space Engine Small 000","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/061 Space Engine Small 001.wav","audio","Space Engine Small 001","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/062 Space Engine Small 002.wav","audio","Space Engine Small 002","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/063 Space Engine Small 003.wav","audio","Space Engine Small 003","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/064 Space Engine Small 004.wav","audio","Space Engine Small 004","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/065 Space Engine 000.wav","audio","Space Engine 000","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/066 Space Engine 001.wav","audio","Space Engine 001","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/067 Space Engine 002.wav","audio","Space Engine 002","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/068 Space Engine 003.wav","audio","Space Engine 003","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/069 Thruster Fire 000.wav","audio","Thruster Fire 000","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/070 Thruster Fire 001.wav","audio","Thruster Fire 001","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/071 Thruster Fire 002.wav","audio","Thruster Fire 002","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/072 Thruster Fire 003.wav","audio","Thruster Fire 003","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Sci-fi/073 Thruster Fire 004.wav","audio","Thruster Fire 004","sci fi robot machine laser explosion взрыв sfx sound audio звук"],
["Announcer/001 Female 1.wav","audio","Female 1","voice countdown challenge голос sfx sound audio звук"],
["Announcer/002 Female 10.wav","audio","Female 10","voice countdown challenge голос sfx sound audio звук"],
["Announcer/003 Female 2.wav","audio","Female 2","voice countdown challenge голос sfx sound audio звук"],
["Announcer/004 Female 3.wav","audio","Female 3","voice countdown challenge голос sfx sound audio звук"],
["Announcer/005 Female 4.wav","audio","Female 4","voice countdown challenge голос sfx sound audio звук"],
["Announcer/006 Female 5.wav","audio","Female 5","voice countdown challenge голос sfx sound audio звук"],
["Announcer/007 Female 6.wav","audio","Female 6","voice countdown challenge голос sfx sound audio звук"],
["Announcer/008 Female 7.wav","audio","Female 7","voice countdown challenge голос sfx sound audio звук"],
["Announcer/009 Female 8.wav","audio","Female 8","voice countdown challenge голос sfx sound audio звук"],
["Announcer/010 Female 9.wav","audio","Female 9","voice countdown challenge голос sfx sound audio звук"],
["Announcer/011 Female Congratulations.wav","audio","Female Congratulations","voice countdown challenge голос sfx sound audio звук"],
["Announcer/012 Female Correct.wav","audio","Female Correct","voice countdown challenge голос sfx sound audio звук"],
["Announcer/013 Female Final Round.wav","audio","Female Final Round","voice countdown challenge голос sfx sound audio звук"],
["Announcer/014 Female Game Over.wav","audio","Female Game Over","voice countdown challenge голос sfx sound audio звук"],
["Announcer/015 Female Go.wav","audio","Female Go","voice countdown challenge голос sfx sound audio звук"],
["Announcer/016 Female Hurry Up.wav","audio","Female Hurry Up","voice countdown challenge голос sfx sound audio звук"],
["Announcer/017 Female Its A Tie.wav","audio","Female Its A Tie","voice countdown challenge голос sfx sound audio звук"],
["Announcer/018 Female Level.wav","audio","Female Level","voice countdown challenge голос sfx sound audio звук"],
["Announcer/019 Female Level Up.wav","audio","Female Level Up","voice countdown challenge голос sfx sound audio звук"],
["Announcer/020 Female Mission Completed.wav","audio","Female Mission Completed","voice countdown challenge голос sfx sound audio звук"],
["Announcer/021 Female Mission Failed.wav","audio","Female Mission Failed","voice countdown challenge голос sfx sound audio звук"],
["Announcer/022 Female New Highscore.wav","audio","Female New Highscore","voice countdown challenge голос sfx sound audio звук"],
["Announcer/023 Female Objective Achieved.wav","audio","Female Objective Achieved","voice countdown challenge голос sfx sound audio звук"],
["Announcer/024 Female Power Up.wav","audio","Female Power Up","voice countdown challenge голос sfx sound audio звук"],
["Announcer/025 Female Ready.wav","audio","Female Ready","voice countdown challenge голос sfx sound audio звук"],
["Announcer/026 Female Round.wav","audio","Female Round","voice countdown challenge голос sfx sound audio звук"],
["Announcer/027 Female Set.wav","audio","Female Set","voice countdown challenge голос sfx sound audio звук"],
["Announcer/028 Female Time Over.wav","audio","Female Time Over","voice countdown challenge голос sfx sound audio звук"],
["Announcer/029 Female War Call For Backup.wav","audio","Female War Call For Backup","voice countdown challenge голос sfx sound audio звук"],
["Announcer/030 Female War Cover Me.wav","audio","Female War Cover Me","voice countdown challenge голос sfx sound audio звук"],
["Announcer/031 Female War Fire In The Hole.wav","audio","Female War Fire In The Hole","voice countdown challenge голос sfx sound audio звук"],
["Announcer/032 Female War Get Down.wav","audio","Female War Get Down","voice countdown challenge голос sfx sound audio звук"],
["Announcer/033 Female War Go Go Go.wav","audio","Female War Go Go Go","voice countdown challenge голос sfx sound audio звук"],
["Announcer/034 Female War Hold.wav","audio","Female War Hold","voice countdown challenge голос sfx sound audio звук"],
["Announcer/035 Female War Look Out.wav","audio","Female War Look Out","voice countdown challenge голос sfx sound audio звук"],
["Announcer/036 Female War Medic.wav","audio","Female War Medic","voice countdown challenge голос sfx sound audio звук"],
["Announcer/037 Female War Reloading.wav","audio","Female War Reloading","voice countdown challenge голос sfx sound audio звук"],
["Announcer/038 Female War Rpg.wav","audio","Female War Rpg","voice countdown challenge голос sfx sound audio звук"],
["Announcer/039 Female War Sniper.wav","audio","Female War Sniper","voice countdown challenge голос sfx sound audio звук"],
["Announcer/040 Female War Supressing Fire.wav","audio","Female War Supressing Fire","voice countdown challenge голос sfx sound audio звук"],
["Announcer/041 Female War Target Destroyed.wav","audio","Female War Target Destroyed","voice countdown challenge голос sfx sound audio звук"],
["Announcer/042 Female War Target Engaged.wav","audio","Female War Target Engaged","voice countdown challenge голос sfx sound audio звук"],
["Announcer/043 Female War Watch My Back.wav","audio","Female War Watch My Back","voice countdown challenge голос sfx sound audio звук"],
["Announcer/044 Female Wrong.wav","audio","Female Wrong","voice countdown challenge голос sfx sound audio звук"],
["Announcer/045 Female You Lose.wav","audio","Female You Lose","voice countdown challenge голос sfx sound audio звук"],
["Announcer/046 Female You Win.wav","audio","Female You Win","voice countdown challenge голос sfx sound audio звук"],
["Announcer/047 Male 1.wav","audio","Male 1","voice countdown challenge голос sfx sound audio звук"],
["Announcer/048 Male 10.wav","audio","Male 10","voice countdown challenge голос sfx sound audio звук"],
["Announcer/049 Male 2.wav","audio","Male 2","voice countdown challenge голос sfx sound audio звук"],
["Announcer/050 Male 3.wav","audio","Male 3","voice countdown challenge голос sfx sound audio звук"],
["Announcer/051 Male 4.wav","audio","Male 4","voice countdown challenge голос sfx sound audio звук"],
["Announcer/052 Male 5.wav","audio","Male 5","voice countdown challenge голос sfx sound audio звук"],
["Announcer/053 Male 6.wav","audio","Male 6","voice countdown challenge голос sfx sound audio звук"],
["Announcer/054 Male 7.wav","audio","Male 7","voice countdown challenge голос sfx sound audio звук"],
["Announcer/055 Male 8.wav","audio","Male 8","voice countdown challenge голос sfx sound audio звук"],
["Announcer/056 Male 9.wav","audio","Male 9","voice countdown challenge голос sfx sound audio звук"],
["Announcer/057 Male Congratulations.wav","audio","Male Congratulations","voice countdown challenge голос sfx sound audio звук"],
["Announcer/058 Male Correct.wav","audio","Male Correct","voice countdown challenge голос sfx sound audio звук"],
["Announcer/059 Male Final Round.wav","audio","Male Final Round","voice countdown challenge голос sfx sound audio звук"],
["Announcer/060 Male Game Over.wav","audio","Male Game Over","voice countdown challenge голос sfx sound audio звук"],
["Announcer/061 Male Go.wav","audio","Male Go","voice countdown challenge голос sfx sound audio звук"],
["Announcer/062 Male Hold.wav","audio","Male Hold","voice countdown challenge голос sfx sound audio звук"],
["Announcer/063 Male Hurry Up.wav","audio","Male Hurry Up","voice countdown challenge голос sfx sound audio звук"],
["Announcer/064 Male Its A Tie.wav","audio","Male Its A Tie","voice countdown challenge голос sfx sound audio звук"],
["Announcer/065 Male Level.wav","audio","Male Level","voice countdown challenge голос sfx sound audio звук"],
["Announcer/066 Male Level Up.wav","audio","Male Level Up","voice countdown challenge голос sfx sound audio звук"],
["Announcer/067 Male Mission Completed.wav","audio","Male Mission Completed","voice countdown challenge голос sfx sound audio звук"],
["Announcer/068 Male Mission Failed.wav","audio","Male Mission Failed","voice countdown challenge голос sfx sound audio звук"],
["Announcer/069 Male New Highscore.wav","audio","Male New Highscore","voice countdown challenge голос sfx sound audio звук"],
["Announcer/070 Male Objective Achieved.wav","audio","Male Objective Achieved","voice countdown challenge голос sfx sound audio звук"],
["Announcer/071 Male Power Up.wav","audio","Male Power Up","voice countdown challenge голос sfx sound audio звук"],
["Announcer/072 Male Ready.wav","audio","Male Ready","voice countdown challenge голос sfx sound audio звук"],
["Announcer/073 Male Round.wav","audio","Male Round","voice countdown challenge голос sfx sound audio звук"],
["Announcer/074 Male Set.wav","audio","Male Set","voice countdown challenge голос sfx sound audio звук"],
["Announcer/075 Male Time Over.wav","audio","Male Time Over","voice countdown challenge голос sfx sound audio звук"],
["Announcer/076 Male War Call For Backup.wav","audio","Male War Call For Backup","voice countdown challenge голос sfx sound audio звук"],
["Announcer/077 Male War Cover Me.wav","audio","Male War Cover Me","voice countdown challenge голос sfx sound audio звук"],
["Announcer/078 Male War Fire In The Hole.wav","audio","Male War Fire In The Hole","voice countdown challenge голос sfx sound audio звук"],
["Announcer/079 Male War Get Down.wav","audio","Male War Get Down","voice countdown challenge голос sfx sound audio звук"],
["Announcer/080 Male War Go Go Go.wav","audio","Male War Go Go Go","voice countdown challenge голос sfx sound audio звук"],
["Announcer/081 Male War Look Out.wav","audio","Male War Look Out","voice countdown challenge голос sfx sound audio звук"],
["Announcer/082 Male War Medic.wav","audio","Male War Medic","voice countdown challenge голос sfx sound audio звук"],
["Announcer/083 Male War Reloading.wav","audio","Male War Reloading","voice countdown challenge голос sfx sound audio звук"],
["Announcer/084 Male War Rpg.wav","audio","Male War Rpg","voice countdown challenge голос sfx sound audio звук"],
["Announcer/085 Male War Sniper.wav","audio","Male War Sniper","voice countdown challenge голос sfx sound audio звук"],
["Announcer/086 Male War Suppressing Fire.wav","audio","Male War Suppressing Fire","voice countdown challenge голос sfx sound audio звук"],
["Announcer/087 Male War Target Destroyed.wav","audio","Male War Target Destroyed","voice countdown challenge голос sfx sound audio звук"],
["Announcer/088 Male War Target Engaged.wav","audio","Male War Target Engaged","voice countdown challenge голос sfx sound audio звук"],
["Announcer/089 Male War Watch My Back.wav","audio","Male War Watch My Back","voice countdown challenge голос sfx sound audio звук"],
["Announcer/090 Male Wrong.wav","audio","Male Wrong","voice countdown challenge голос sfx sound audio звук"],
["Announcer/091 Male You Lose.wav","audio","Male You Lose","voice countdown challenge голос sfx sound audio звук"],
["Announcer/092 Male You Win.wav","audio","Male You Win","voice countdown challenge голос sfx sound audio звук"],
["Arcade voice/001 1.wav","audio","1","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/002 10.wav","audio","10","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/003 2.wav","audio","2","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/004 3.wav","audio","3","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/005 4.wav","audio","4","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/006 5.wav","audio","5","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/007 6.wav","audio","6","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/008 7.wav","audio","7","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/009 8.wav","audio","8","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/010 9.wav","audio","9","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/011 Arcade Mode.wav","audio","Arcade Mode","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/012 Battle Mode.wav","audio","Battle Mode","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/013 Begin.wav","audio","Begin","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/014 Championship Mode.wav","audio","Championship Mode","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/015 Choose Your Character.wav","audio","Choose Your Character","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/016 Combo.wav","audio","Combo","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/017 Combo Breaker.wav","audio","Combo Breaker","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/018 Deathmatch.wav","audio","Deathmatch","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/019 Fight.wav","audio","Fight","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/020 Final Round.wav","audio","Final Round","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/021 Flawless Victory.wav","audio","Flawless Victory","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/022 Game Over.wav","audio","Game Over","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/023 Kill Her.wav","audio","Kill Her","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/024 Kill Him.wav","audio","Kill Him","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/025 Kill It.wav","audio","Kill It","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/026 Loser.wav","audio","Loser","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/027 Multi Kill.wav","audio","Multi Kill","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/028 Player 1.wav","audio","Player 1","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/029 Player 2.wav","audio","Player 2","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/030 Prepare Yourself.wav","audio","Prepare Yourself","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/031 Ready.wav","audio","Ready","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/032 Round 1.wav","audio","Round 1","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/033 Round 2.wav","audio","Round 2","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/034 Round 3.wav","audio","Round 3","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/035 Round 4.wav","audio","Round 4","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/036 Round 5.wav","audio","Round 5","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/037 Story Mode.wav","audio","Story Mode","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/038 Sudden Death.wav","audio","Sudden Death","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/039 Survival Mode.wav","audio","Survival Mode","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/040 Tie.wav","audio","Tie","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/041 Tie Breaker.wav","audio","Tie Breaker","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/042 Time.wav","audio","Time","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/043 Winner.wav","audio","Winner","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/044 You Lose.wav","audio","You Lose","game voice winner fight countdown голос sfx sound audio звук"],
["Arcade voice/045 You Win.wav","audio","You Win","game voice winner fight countdown голос sfx sound audio звук"],
["Overlays/026 Old Film Dust.mp4","screen","Old Film Dust","oldfilmoverlay scratches 35mm dust grain dirt film black overlay пленка царапины пыль"]
];
// @endmedia

[
 ["Cinema Bars",.108,0],["Vertical Mattes",.12,1],["Wide Screen",.065,0],["Split Screen",.008,2]
].forEach(function(a){
    overlay(a[0],"letterbox matte widescreen полосы кино",function(x){
        var l=shape(x,.5,.5),u=x.u,w=x.w/u,h=x.h/u,m=Math.min(.45,a[1]*x.k);
        if(a[2]===2)box(l,x,w*m,h,0,white,0,0);
        else [-1,1].forEach(function(j){
            if(a[2])box(l,x,w*m,h,0,ink,j*w*(1-m)/2,0);
            else box(l,x,w,h*m,0,"000000",0,j*h*(1-m)/2);
        });
        key(l.opacity,x.s,[0,0,.13,100,.9,100,1,0]);
    });
});

var settings="Pickle Composer.v1";
function read(k,def){
    try{if(app.settings.haveSetting(settings,k))return app.settings.getSetting(settings,k);}catch(ignore){}
    return def;
}
function save(k,v){app.settings.saveSetting(settings,k,v);}
function join(dir,rel){return dir.replace(/[\\\/]+$/,"")+"/"+rel;}
function findFootage(file){
    var p=app.project,n=p.numItems,src=file.fsName.replace(/\\/g,"/");
    for(var i=1;i<=n;i++){
        var it=p.item(i);
        if(it instanceof FootageItem && it.file && it.file.fsName.replace(/\\/g,"/")===src)return it;
    }
    var io=new ImportOptions(file);io.sequence=false;
    return p.importFile(io);
}
function putClip(item,dir,opt){
    var c=app.project.activeItem;
    check(c instanceof CompItem,"Open a composition");
    var start=Math.max(0,c.time),timeLeft=c.duration-start;
    check(timeLeft>=c.frameDuration*.9,"Move inside the composition");
    var mode=opt.mode==="Auto"?item.mode:opt.mode.toLowerCase();
    var audio=item.mode==="audio",sticker=item.mode==="sticker";
    var file=new File(join(dir,item.rel));
    app.beginUndoGroup("Pickle Composer · "+item.name);
    try{
        var f=findFootage(file);
        check(f,"Relink the Clips folder");
        var l=c.layers.add(f),still=f.mainSource.isStill;
        var length=Math.min(timeLeft,still?(opt.length||3):(opt.length?Math.min(opt.length,f.duration):f.duration));
        l.startTime=start;l.inPoint=start;l.outPoint=start+length;
        l.name="PC · "+item.name;
        if(audio){
            if(l.hasVideo)l.enabled=false;
            l.audioEnabled=true;
        }else{
            var w=f.width,h=f.height;
            check(w>0&&h>0,"Media has no video");
            var fill=opt.fit==="Fill"||(opt.fit==="Auto"&&!sticker&&item.cat!=="Reactions"&&mode!=="green");
            var scale=100*(fill?Math.max(c.width/w,c.height/h):Math.min(c.width/w,c.height/h));
            if(sticker&&opt.fit==="Auto")scale=30*Math.min(c.width,c.height)/Math.max(w,h);
            l.scale.setValue([scale,scale,100]);l.position.setValue([c.width/2,c.height/2,0]);
            if(l.hasAudio)l.audioEnabled=opt.sound;
            if(mode==="green")effect(l,"Linear Color Key",{2:rgb("00ff00"),3:2,4:19,5:9});
            if(mode==="screen")l.blendingMode=BlendingMode.SCREEN;
            if(mode==="add")l.blendingMode=BlendingMode.ADD;
            if(mode==="multiply")l.blendingMode=BlendingMode.MULTIPLY;
            if(mode==="overlay")l.blendingMode=BlendingMode.OVERLAY;
        }
        selectOnly(c,[l]);return l;
    }finally{app.endUndoGroup();}
}
function clipsCatalog(){
    return media.map(function(m,i){
        var path=m[0],parts=path.split("/"),name=m[2]||parts[1].slice(4).replace(/\.[^.]+$/,"");
        var type=m[1]==="audio"?"Audio":frames[i]?"Video":"Images";
        var overlay=type!=="Audio"&&(/^(Stock|Overlays|Impact|Green screen|Light masks|Particles|Paint|Puffs)$/.test(parts[0])||/^(screen|add|multiply|green|overlay)$/.test(m[1]));
        return {cat:parts[0],name:name,id:i,type:type,mode:m[1],rel:path,overlay:overlay,
            words:normalize(name+" "+path+" "+m[1]+" "+type+" "+(m[3]||"")+(overlay?" overlays оверлеи оверлей наложение":""))};
    });
}
function normalize(t){return String(t).toLowerCase().replace(/ё/g,"е").trim();}
function sceneType(p){
    if(p.cat===IN||p.cat===OUT||p.cat===ID||p.cat===D3)return "icon";
    if(p.cat===GR||(p.cat===FX&&/Color|Tint|Aqua|Orange|Rose|Monochrome|Vibrance|Desaturate|Contrast|Negative|Poster|Channel|Fringe|Vision|Comic Print|Vignette|Grain|Blue Ghost|RGB Drift|Retro 8-bit|LED Glow|Polarize|Saturation/.test(p.name)))return "photo";
    return "scene";
}
function uid(p){return p.cat+"|"+p.name;}
function filter(all,cat,query,stars){
    var words=normalize(query).split(/\s+/),saved=[],rest=[],fav=cat.indexOf("Favorites")===0;
    if(fav)cat=cat.slice(12)||"All";
    all.forEach(function(p){
        var pinned=stars[uid(p)];
        var match=cat==="All"||cat===p.cat||cat===p.type;
        if(p.type&&cat==="Overlays"&&!fav)match=!!p.overlay;
        if(p.type&&cat==="Overlay files")match=p.cat==="Overlays";
        if((fav&&!pinned)||!match)return;
        for(var j=0;j<words.length;j++)if(p.words.indexOf(words[j])===-1)return;
        (pinned?saved:rest).push(p);
    });
    saved.sort(function(a,b){return Number(stars[uid(b)])-Number(stars[uid(a)]);});
    if(cat==="Overlays"&&rest.length&&rest[0].type){
        var originals=[],more=[];
        rest.forEach(function(a){(a.cat==="Overlays"?originals:more).push(a);});
        rest=originals.concat(more);
    }
    return saved.concat(rest);
}
function nval(field,lo,hi,empty){
    var s=field.text.trim().replace(",",".");
    var n=s===""?empty:Number(s);
    check(isFinite(n)&&n>=lo&&n<=hi,"Enter "+lo+" to "+hi);
    return n;
}
function itemText(d){return d.selection?d.selection.text:"";}
function panel(host){
    var ui=host instanceof Panel?host:new Window("palette","\uD83E\uDD52 Pickle Composer",undefined,{resizeable:true});
    var stars={},dir=read("clips",""),lastRank=1;
    var syncPreset=function(){},syncClips=function(){},stopScene=function(){};
    // Preserve favorites from the earlier panel without inheriting old media paths.
    if(!read("stars","")){
        try{if(app.settings.haveSetting("FenceMaster.v1","stars"))save("stars",app.settings.getSetting("FenceMaster.v1","stars"));}catch(ignored){}
    }
    try{stars=JSON.parse(read("stars","{}"))||{};}catch(ignore){}
    Object.keys(stars).forEach(function(k){lastRank=Math.max(lastRank,Number(stars[k])||1);});
    var arrange=[];
    var W=416,H=564;
    function background(){
        var g=this.graphics;
        g.newPath();g.rectPath(0,0,this.size[0],this.size[1]);
        g.fillPath(g.newBrush(g.BrushType.SOLID_COLOR,[0,0,0,1]));
    }
    function fill(c){
        c.margins=0;c.spacing=0;
        c.graphics.backgroundColor=c.graphics.newBrush(c.graphics.BrushType.SOLID_COLOR,[0,0,0,1]);
        return c;
    }
    function place(c,x,y,w,h){
        c.bounds=[x,y,x+Math.max(1,w),y+Math.max(1,h)];
    }
    fill(ui);ui.minimumSize=[288,370];ui.size=[W,H];
    var tabs=fill(ui.add("tabbedpanel",undefined,undefined,{name:"pages"}));
    var art=fill(tabs.add("tab",undefined,"Presets",{name:"presets"}));
    var bin=fill(tabs.add("tab",undefined,"Clips",{name:"clips"}));
    tabs.selection=art;
    function browser(root,prefix,all,cats,isClip){
        var busy=false;
        function ctl(type,label,key,tip){
            var c=root.add(type,undefined,label,{name:prefix+key});
            if(tip)c.helpTip=tip;
            return c;
        }
        function label(text,key){return ctl("statictext",text,key);}
        function btn(text,key,tip){return ctl("button",text,key,tip);}
        function edit(text,key,tip){return ctl("edittext",text,key,tip);}
        function drop(items,key,tip){var c=ctl("dropdownlist",items,key,tip);c.selection=0;return c;}
        // The native theme ignores backgroundColor on tab containers. Paint a bottom layer.
        var back=label("","Black");back.onDraw=background;
        var category=drop(["All"],"Category","Browse categories and favorites");
        var star=btn("Save","Save","Add to Favorites");
        var findLabel=label("Find","Find");
        var query=edit("","Search","Filter the entire category by name or keyword");
        var clear=btn("Clear","Clear","Clear search and return to All");
        var list=ctl("listbox",[],"List","Scroll the complete list. Select a row to preview.");
        var poster,play,link,secs,power,txt,field,mode,fit,sound,desc,reset,sec,amount;
        var found=[],active=null,lastLabel="",overTime=false;
        var hovered=null,loop=null,started=0,lastFrame=-1,playing=null,stopId=null;
        var srcKey="",user=null,stage,swap,restore,pause,paused=false,firstFrameAt=0,scenePath="",built={},sceneHint="";
        var showTitle=false,tokenForList=null;
        var count=label("","Count"),videoTip="Hover the preview to play. Select a row to insert.";
        if(isClip){
            poster=ctl("image",undefined,"Preview",videoTip);
            poster.addEventListener("mouseover",function(){if(active)preview(active);});
            poster.addEventListener("mouseout",function(){rest();});
            play=btn("Play","Play","Play or stop the selected media");
            link=btn(dir?"Relink":"Link Clips","Link","Choose the extracted Clips directory");
            sec=label("Sec","Sec");
            secs=edit("0","Time","0 uses the original length. Stills default to 3 seconds.");
            mode=drop(["Auto","Screen","Add","Green","Multiply","Overlay","Normal"],"Blend","Blend or key color");
            fit=drop(["Auto","Fill","Fit"],"Fit","Frame fitting");
            sound=ctl("checkbox","Audio","Sound","Keep video audio. Sound effects always play.");
        }else{
            stage=ctl("image",undefined,"Scene","Click to pause or resume");
            pause=btn("Pause","Pause","Pause or resume the preset sample");
            swap=btn("Change image","Change","Select a sample image for this category");
            restore=btn("Default","Default","Use the original sample");
            sec=label("Sec","Sec");
            secs=edit("0.55","Time","Duration in seconds. For Idle, one cycle.");
            amount=label("Power %","Strength");
            power=edit("100","Power","Strength or size, 10 to 200 percent");
            reset=btn("Reset","Reset","Reset timing, title and strength");
            field=label("Title","Label");
            txt=edit("","Text","Enter a title, label or count. Leave blank to style selected text.");
        }
        desc=label("","Info");
        var go=btn(isClip?"Insert":"Apply","Apply","Apply in a single undo step");
        var fullInfo="";
        function info(msg){
            fullInfo=msg;
            var max=Math.max(14,Math.floor((desc.size[0]-4)/7.3));
            desc.text=msg.length>max?msg.slice(0,max-1)+"…":msg;desc.helpTip=msg;
        }
        // ScriptUI fill stretches the tab strip but centers its contents in 0.27.
        // Set actual child bounds in the dock's coordinate space on every resize.
        function fitPage(w,h){
            var pad=w>=560?9:6,gap=h<450?4:6;
            var col=w-2*pad,right=w-pad,y=30;
            var bar=h<445?23:h<570?26:29;
            var action=Math.max(64,Math.min(118,Math.round(col*.21)));
            var applyW=Math.max(86,Math.min(168,Math.round(col*.28)));
            var iconW=Math.min(Math.round(col*.55),Math.round(h*.37),350);
            var ph=Math.max(81,Math.round(iconW*9/16));
            var pw=Math.round(ph*16/9);
            pw=Math.min(col-116-gap,pw);
            ph=Math.round(pw*9/16);
            place(back,0,25,w,h-25);
            place(category,pad,y,col-action-gap,bar);
            place(star,right-action,y,action,bar);
            y+=bar+gap;
            place(findLabel,pad,y,31,bar);
            place(query,pad+34,y,col-34-action-gap,bar);
            place(clear,right-action,y,action,bar);
            y+=bar+gap;
            var bottom=h-pad-bar;
            place(desc,pad,bottom,col-applyW-gap,bar);place(go,right-applyW,bottom,applyW,bar);
            bottom-=gap+bar;
            if(isClip){
                var col1=Math.round((col-2*gap-72)*.57);
                place(mode,pad,bottom,col1,bar);place(fit,pad+col1+gap,bottom,col-col1-2*gap-72,bar);place(sound,right-72,bottom,72,bar);
            }else{
                field.visible=txt.visible=showTitle;
                if(showTitle){
                    place(field,pad,bottom,42,bar);place(txt,pad+42,bottom,col-42,bar);
                    bottom-=gap+bar;
                }else{
                    place(field,0,0,1,1);place(txt,0,0,1,1);
                }
                var n1=Math.floor((col-action-26-59-3*gap)/2),x=pad+26;
                place(sec,pad,bottom,26,bar);place(secs,x,bottom,n1,bar);x+=n1+gap;
                place(amount,x,bottom,59,bar);x+=59+gap;
                place(power,x,bottom,right-action-gap-x,bar);place(reset,right-action,bottom,action,bar);
            }
            var imageY=bottom-gap-ph,ctrlX=pad+pw+gap,ctrlW=right-ctrlX;
            var bh=Math.min(bar+3,Math.floor((ph-6)/3)),step=Math.floor((ph-bh)/2);
            place(isClip?poster:stage,pad,imageY,pw,ph);
            if(isClip){
                place(play,ctrlX,imageY,ctrlW,bh);place(link,ctrlX,imageY+step,ctrlW,bh);
                place(sec,ctrlX,imageY+ph-bh,28,bh);place(secs,ctrlX+28,imageY+ph-bh,ctrlW-28,bh);
            }else{
                place(pause,ctrlX,imageY,ctrlW,bh);place(swap,ctrlX,imageY+step,ctrlW,bh);
                place(restore,ctrlX,imageY+ph-bh,ctrlW,bh);
            }
            // Keep the count next to the active category without reducing list height.
            var badge=Math.min(84,Math.max(46,Math.round(col*.15)));
            place(findLabel,pad,y-bar-gap,31,bar);
            place(query,pad+34,y-bar-gap,col-34-action-2*gap-badge,bar);
            place(count,right-action-gap-badge,y-bar-gap,badge,bar);
            place(list,pad,y,col,imageY-gap-y);
            info(fullInfo);
        }
        arrange.push(fitPage);
        var hints={};
        hints[TR]="2 layers · cut / overlap";hints[TY]="Select text or type";hints[TA]="Select text · playhead";
        hints[IN]="Layer · playhead";hints[OUT]="Layer · ends at out";hints[ID]="Loop · sec per cycle";
        hints[D3]="Layer · 3D motion";hints[OVL]="New · at playhead";hints[FX]="Layer · effects";hints[GR]="Layer · color grade";hints[LIGHT]="Layer · light";
        function duration(p){
            if(p.cat===ID)return "2.4";
            if(p.cat===OVL)return p.name==="Countdown"?"10":"2";
            if(p.cat===TA||p.cat===D3||p.cat===LIGHT)return "0.85";
            return p.cat===TR?"0.45":"0.55";
        }
        function still(p,index){
            if(!dir||!p){poster.image=null;return;}
            var name="Cache/"+p.id+(p.type==="Video"?"/"+(index||Math.min(10,frames[p.id]))+".jpg":".png");
            poster.image=ScriptUI.newImage(new File(join(dir,name)));
            poster.helpTip=p.name+" · "+(p.type==="Audio"?(times[p.id]/1000).toFixed(2)+" seconds":p.cat);
        }
        function rest(){
            if(loop!==null)app.cancelTask(loop);
            loop=null;hovered=null;
            if(poster)still(active);if(play&&!playing)play.text="Play";
        }
        function preview(p){
            if(p===hovered||!dir)return;
            rest();hovered=p;
            if(p.type!=="Video"){still(p);return;}
            started=Date.now();lastFrame=1;still(p,1);if(!playing)play.text="Stop";
            loop=app.scheduleTask("$.global.fmNextFrame()",62,true);
        }
        function halt(notify){
            if(stopId!==null)app.cancelTask(stopId);
            stopId=null;
            if(notify&&playing)save("audition","PCPLAY1_STOP_"+Date.now()+"_END");
            playing=null;if(play)play.text="Play";
        }
        if(isClip){
            $.global.fmNextFrame=function(){
                if(!hovered||ui.visible===false||tabs.selection!==bin){rest();return;}
                var f=1+Math.floor(Math.max(0,Date.now()-started)*.016)%frames[hovered.id];
                if(lastFrame!==f){lastFrame=f;still(hovered,f);}
            };
            var soundStart=0;
            $.global.fmAudioEnd=function(){
                if(!playing)return;
                var elapsed=Date.now()-soundStart,ms=Math.min(30000,times[playing.id]||3000);
                if(elapsed>=ms+180){halt(false);if(active)info(active.name);return;}
                play.text="Stop   "+(Math.min(ms,elapsed)/1000).toFixed(1)+" s";
            };
            play.onClick=function(){
                if(playing){halt(true);change();return;}
                if(active&&active.type==="Video"){
                    if(!dir&&!choose())return;
                    if(hovered===active)rest();else preview(active);return;
                }
                if(!active||active.type!=="Audio"||(!dir&&!choose()))return;
                playing=active;
                save("audition","PCPLAY1_"+active.id+"_"+Date.now()+"_END");
                play.text="Stop";info("Use Pickle Composer.exe");
                soundStart=Date.now();stopId=app.scheduleTask("$.global.fmAudioEnd()",125,true);
            };
            syncClips=function(){link.text=dir?"Relink":"Link Clips";rest();halt(true);};
            ui.onClose=function(){stopScene();rest();halt(true);return true;};
            tabs.onChange=function(){syncClips();syncPreset();};
        }else{
            // All samples come from a separate project. The active comp stays untouched.
            stopScene=function(){
                if(loop!==null)app.cancelTask(loop);
                loop=null;
            };
            function showFrame(n){
                var file=join(dir,scenePath+"/f_"+("00000"+n).slice(-5)+".png");
                stage.image=ScriptUI.newImage(new File(file));
                lastFrame=n;
            }
            function readSource(){
                if(srcKey==="scene")return null;
                try{
                    var data=JSON.parse(read("sample_"+srcKey,"null"));
                    if(data&&/^[0-9]{10,16}$/.test(data.token)&&data.path)return data;
                }catch(ignore){}
                return null;
            }
            $.global.pcNextSample=function(){
                if(!active||ui.visible===false||tabs.selection!==art||!dir){stopScene();return;}
                var now=Date.now();
                if(firstFrameAt>now){
                    // File.exists is virtual in some hosts. Retain a timed fallback there.
                    if(!(new File(join(dir,scenePath+"/f_00031.png"))).exists)return;
                }
                if(firstFrameAt){
                    built[scenePath]=true;firstFrameAt=0;started=now;
                    pause.text=paused?"Play":"Pause";pause.enabled=true;
                }
                var f=paused?14:Math.floor(Math.max(0,now-started)/50)%32;
                if(f!==lastFrame)showFrame(f);
                if(paused)stopScene();
            };
            syncPreset=function(){
                stopScene();
                if(tabs.selection!==art)return;
                stage.image=null;
                srcKey=active?sceneType(active):"scene";
                user=readSource();
                var custom=srcKey!=="scene";
                sceneHint=srcKey==="icon"?"Motion":srcKey==="photo"?"Before / After":active&&active.cat===TY?"Title style":active&&active.cat===TA?"Text motion":active&&active.cat===OVL?"Overlay":"A  →  B";
                var staticStyle=active&&active.cat===TY;
                pause.enabled=!!(active&&dir&&!staticStyle);
                pause.text=staticStyle?"Title style":paused?"Play":"Pause";
                swap.text=!dir?"Link Clips":custom?"Change image":sceneHint;
                swap.enabled=!dir||custom;
                swap.helpTip=!dir?"Choose Pickle Composer / Clips":custom?"Choose a local PNG or JPEG. Start Pickle Composer.exe first.":sceneHint;
                restore.text=custom?"Default":"Relink";
                restore.enabled=!!dir&&(!custom||!!user);
                restore.helpTip=custom?"Restore the built-in "+(srcKey==="photo"?"cow photo":"cucumber"):"Choose the Clips folder";
                stage.helpTip=!dir?"Link Clips to view samples":sceneHint+" · "+(user?user.path:"Default")+" · Click to pause";
                if(!active||!dir)return;
                lastFrame=-1;started=Date.now();firstFrameAt=0;
                scenePath="Studio/"+active.index;
                if(user){
                    scenePath="Studio/Custom/"+user.token+"-"+active.index;
                    save("render","PCR1_"+active.index+"_"+user.token+"_"+Date.now()+"_"+encodeURIComponent(user.path)+"_END");
                    if(!built[scenePath]){
                        firstFrameAt=started+2800;
                        stage.image=ScriptUI.newImage(new File(user.path));
                        pause.text="Rendering…";pause.enabled=false;
                    }
                }
                if(!firstFrameAt)showFrame(staticStyle||paused?14:0);
                if(!staticStyle&&(!paused||firstFrameAt))loop=app.scheduleTask("$.global.pcNextSample()",50,true);
            };
            pause.onClick=function(){
                if(!pause.enabled)return;
                paused=!paused;pause.text=paused?"Play":"Pause";
                if(paused)stopScene();
                else{
                    started=Date.now()-Math.max(0,lastFrame)*50;
                    loop=app.scheduleTask("$.global.pcNextSample()",50,true);
                }
            };
            stage.addEventListener("click",function(){pause.onClick();});
            swap.onClick=function(){
                if(!dir){choose();return;}
                if(srcKey==="scene")return;
                var file=File.openDialog("Choose a preview image · PNG or JPEG","Images:*.png;*.jpg;*.jpeg",false);
                if(!file)return;
                var path=file.fsName;
                if(!/^[A-Za-z]:[\\/].+\.(png|jpe?g)$/i.test(path)){info("Choose a local PNG or JPEG");return;}
                save("sample_"+srcKey,JSON.stringify({token:String(Date.now()),path:path}));
                paused=false;syncPreset();info("Use Pickle Composer.exe");
            };
            restore.onClick=function(){
                if(srcKey==="scene"){choose();return;}
                save("sample_"+srcKey,"");save("render","");paused=false;
                syncPreset();info(hints[active.cat]);
            };
        }
        function change(){
            if(busy)return;
            active=list.selection?found[list.selection.index]:null;
            go.enabled=star.enabled=!!active;
            if(isClip){
                if(playing&&active!==playing)halt(true);
                rest();
                var au=!!active&&active.type==="Audio";
                play.enabled=au||!!active&&active.type==="Video";mode.enabled=fit.enabled=!!active&&!au;
                sound.enabled=!!active&&active.type==="Video";
                if(active)list.helpTip=active.name+" · "+active.cat;
            }
            if(!isClip)syncPreset();
            if(!active){if(!isClip&&showTitle){showTitle=false;fitPage(W,H);}info("No results");star.text="Save";return;}
            star.text=stars[uid(active)]?"Saved":"Save";
            star.helpTip=star.text==="Saved"?"Remove from Favorites":"Add to Favorites";
            if(isClip)info(dir?active.cat+" · "+(au?(times[active.id]/1000).toFixed(2)+" s":active.mode):"Link the Clips folder");
            else{
                list.helpTip=active.cat+" · "+active.name;
                var tag=active.label||"";
                if(lastLabel!==tag)txt.text="";
                lastLabel=tag;field.text=tag||"Text";txt.enabled=!!tag;field.enabled=!!tag;
                if(showTitle!==!!tag){showTitle=!!tag;fitPage(W,H);}
                if(!overTime)secs.text=duration(active);
                secs.enabled=active.cat!==GR&&active.cat!==FX&&active.cat!==TY;
                info(dir?hints[active.cat]:"Link Clips for samples");
            }
        }
        function show() {
            busy=true;
            list.removeAll();
            anchorY=0;anchorIndex=0;
            var cat=itemText(category),mixed=cat==="All"||cat==="Favorites"||isClip&&/^(Video|Audio|Images|Overlays)$/.test(cat);
            for(var i=0;i<found.length;i++){
                var p=found[i],mark=stars[uid(p)]?"★  ":"";
                list.add("item",mark+p.name+(mixed?"   /   "+p.cat:""));
            }
            if(found.length)list.selection=0;
            count.text=String(found.length);
            count.helpTip=found.length+(isClip?" clips":" presets");
            busy=false;change();
        }
        function folders(){
            busy=true;
            var current=itemText(category),names=["All","Favorites"],pinned={};
            all.forEach(function(p){if(stars[uid(p)])pinned[p.cat]=true;});
            cats.forEach(function(c){if(pinned[c])names.push("Favorites / "+c);});
            if(isClip)names=names.concat(["Video","Audio","Images","Overlays","Overlay files"]);
            cats.forEach(function(c){if(names.indexOf(c)<0)names.push(c);});
            category.removeAll();names.forEach(function(s){category.add("item",s);});
            category.selection=names.indexOf(current)>=0?names.indexOf(current):(current.indexOf("Favorites")===0?1:0);
            busy=false;
        }
        function search(force){
            if(busy)return;
            var cat=itemText(category),key=cat+"\n"+query.text;
            if(force!==true&&key===tokenForList)return;
            tokenForList=key;found=filter(all,cat,query.text,stars);show();
        }
        query.onChanging=search;query.onChange=search;category.onChange=search;if(list)list.onChange=change;
        clear.onClick=function(){query.text="";category.selection=0;search(true);};
        if(isClip){
            // Use the native scrolling list. Row events reference logical pixels.
            var anchorY=0,rowStep=25,anchorIndex=0;
            list.addEventListener("mousedown",function(e){
                if(e.clientX>=list.size[0]-12)return;
                anchorY=e.clientY;
            });
            list.addEventListener("click",function(e){
                if(!list.selection||e.clientX>=list.size[0]-12)return;
                anchorY=e.clientY;anchorIndex=list.selection.index;
            });
            function point(e){
                if(!dir||playing||e.clientX>=list.size[0]-12||e.buttons)return;
                var i=anchorY?anchorIndex+Math.round((e.clientY-anchorY)/rowStep):Math.floor(e.clientY/rowStep);
                var p=found[i];if(p&&p.type==="Video")preview(p);
                else if(hovered)rest();
            }
            list.addEventListener("mouseover",point);list.addEventListener("mousemove",point);
            list.addEventListener("mouseout",rest);
            list.onChange=function(){change();if(active&&active.type==="Video")preview(active);};
        }
        star.onClick=function(){
            if(!active)return;
            var k=uid(active);
            if(stars[k])delete stars[k];else stars[k]=++lastRank;
            save("stars",JSON.stringify(stars));folders();search(true);
        };
        function choose(){
            var folder=Folder.selectDialog("Select Pickle Composer / Clips");
            if(!folder)return false;
            dir=folder.fsName;save("clips",dir);syncClips();change();return true;
        }
        if(isClip)link.onClick=choose;
        else{
            secs.onChanging=secs.onChange=function(){overTime=true;};
            reset.onClick=function(){overTime=false;power.text="100";txt.text="";change();};
        }
        go.onClick=function(){
            if(!active)return;
            try{
                if(isClip){
                    if(!dir&&!choose())return;
                    halt(true);rest();
                    putClip(active,dir,{mode:itemText(mode),fit:itemText(fit),sound:sound.value,length:nval(secs,0,3600,0)});
                    info("Inserted · "+active.name);
                }else info(apply(active,{d:nval(secs,.01,60,.55),k:nval(power,10,200,100)/100,txt:active.label?txt.text:""}));
            }catch(e){
                var msg=String(e.message||e);
                if(isClip&&/file|path|found|open|directory/i.test(msg))msg="Relink Clips · "+msg;
                info(msg);
            }
        };
        folders();search();
    }
    browser(art,"p",presets,groups,false);
    var clips=clipsCatalog(),cats=[];
    clips.forEach(function(a){if(cats.indexOf(a.cat)<0)cats.push(a.cat);});
    browser(bin,"c",clips,cats,true);
    function resize(force){
        var w=Math.max(278,Math.round(ui.size[0])),h=Math.max(360,Math.round(ui.size[1]));
        if(!force&&w===W&&h===H)return;
        W=w;H=h;
        place(tabs,0,0,w,h);place(art,0,0,w,h);place(bin,0,0,w,h);
        arrange.forEach(function(render){render(w,h);});
        ui.layout.resize();
    }
    ui.onResizing=ui.onResize=function(){resize(false);};
    resize(true);
    if(ui instanceof Window)ui.show();else ui.layout.layout(true);
    syncPreset();
}
// @ui
panel(host);
})(this);
