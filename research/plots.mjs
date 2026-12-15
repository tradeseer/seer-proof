// Self-contained SVG. All geometry is derived from integer research outputs
// or recorded benchmark samples. No web fonts, browser scripts or network I/O.
const ink='#f2f5f9', muted='#a5afc0', faint='#818ea3', rule='#293241'
const mint='#58e2c2', coral='#ff8b76', blue='#9eafff', gold='#ffd486', bg='#0d121b'
const round = v => Math.round(v*100)/100
const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const dollars = n => Number(n)/1e6
const signed = n => (n>0?'+':n<0?'−':'')+Math.abs(n).toFixed(2)
const count = n => n.toLocaleString('en-US')
const scale = (lo,hi,a,b) => v => round(a+(v-lo)*(b-a)/(hi-lo))

function panel(id, section, title, caption, height) {
  const elements = []
  const text = (x,y,label,size=15,fill=muted,anchor='start',weight=400,mono=false) => {
    const font = mono ? 'ui-monospace,Menlo,Consolas,monospace' : 'system-ui,Arial,sans-serif'
    elements.push(`<text x="${round(x)}" y="${round(y)}" font-family="${font}" font-size="${size}" text-anchor="${anchor}" font-weight="${weight}" fill="${fill}">${escape(label)}</text>`)
  }
  const rect = (x,y,w,h,color,rx=0) => {
    elements.push(`<rect x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" rx="${rx}" fill="${color}"/>`)
  }
  const line = (x,y,X,Y,color=rule,width=1,dash='') => {
    elements.push(`<path d="M${round(x)} ${round(y)} L${round(X)} ${round(Y)}" stroke="${color}" stroke-width="${width}"${dash?' stroke-dasharray="'+dash+'"':''}/>`)
  }
  const dot = (x,y,r,color) => elements.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`)
  const path = (points,color,width=3,dash='') => {
    const xy=points.map(([x,y])=>round(x)+','+round(y)).join(' ')
    elements.push(`<polyline points="${xy}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round"${dash?' stroke-dasharray="'+dash+'"':''}/>`)
  }
  rect(0,0,1000,height,bg,16)
  text(38,39,'FIG. '+id+'   /   '+section,14,mint,'start',600,true)
  text(962,39,'SEER PROOF',14,faint,'end',600,true)
  text(38,83,title,29,ink,'start',650)
  text(38,115,caption,16)
  const finish = () => [
    `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="${height}" viewBox="0 0 1000 ${height}" role="img" aria-labelledby="title desc">`,
    '<title id="title">'+escape(title)+'</title>',
    '<desc id="desc">'+escape(caption)+'</desc>', ...elements, '</svg>',''
  ].join('\n')
  return {text,rect,line,dot,path,finish}
}

function histogram({masks,sensitivity}) {
  const net = masks.map(r=>Number(r.agentMicroUSD))
  const positive = net.filter(x=>x>0).length
  const p = panel('01','SELECTIVE DISCLOSURE','A single omission flips the sign of the result',
    `Net P&L across all ${count(net.length)} nonempty subsets of the same 12 synthetic slots. Each bar spans $0.50.`,528)
  const {text,rect,line,dot}=p
  const x = scale(-16,10,87,955), y = scale(0,180,411,190)
  const bins = Array(52).fill(0)
  for(const amount of net) if (amount!==0) bins[32+Math.floor(amount/500000)]++
  for (const tick of [0,40,80,120,160]) {
    line(87,y(tick),955,y(tick))
    text(70,y(tick)+5,tick,14,muted,'end',400,true)
  }
  bins.forEach((v,i)=>{
    const start=x(i/2-16)
    rect(start+1,y(v),x(.5)-x(0)-2,y(0)-y(v),i<32?coral:mint,1.5)
  })
  for (let i=-16;i<=10;i+=2) text(x(i),436,i,14,muted,'middle',400,true)
  text(38,171,'SUBSETS',12,faint,'start',600,true)
  const markers = [[sensitivity[0].minMicroUSD,'All slots',-1],[sensitivity[1].maxMicroUSD,'One omitted',1]]
  for (const [v,what,dir] of markers) {
    const a = x(dollars(v))
    line(a,171,a,411,ink,1.5,'4 4')
    dot(a,171,4,ink)
    text(a+dir*11,176,what+'   '+signed(dollars(v)),16,ink,dir<0?'end':'start',600)
  }
  line(38,459,962,459)
  const negative=net.filter(v=>v<0).length
  for(const [a,c,label] of [[40,coral,count(negative)+' negative'],[252,mint,count(positive)+' positive'],
    [454,muted,(net.length-negative-positive)+' flat (excluded from bars)']]) {
    rect(a,486,10,10,c,2)
    text(a+19,497,label,15,ink)
  }
  text(960,497,'NET P&L  /  USD',13,faint,'end',600,true)
  return p.finish()
}

function paths({path:rows}) {
  const p=panel('02','PAIRED REPLAY','When did an early exit help?',
    'Same entry, size and direction. Only the exit time changes. The lower panel isolates each decision.',570)
  const {line,text,dot,path,rect}=p
  const x=scale(0,rows.length,85,791), y=scale(-14,8,355,176), z=scale(-10,10,512,395)
  for(const tick of [5,0,-5,-10]){
    line(85,y(tick),791,y(tick),tick?rule:faint)
    text(68,y(tick)+5,tick,14,muted,'end',400,true)
  }
  text(39,155,'CUMULATIVE P&L   /   USD',13,faint,'start',600,true)
  for(const [key,c,label,dash] of [['cumulativeHoldMicroUSD',blue,'Held','6 5'],['cumulativeAgentMicroUSD',mint,'Agent','']]){
    const vs=[0,...rows.map(r=>dollars(r[key]))]
    const pts=vs.map((v,i)=>[x(i),y(v)])
    path(pts,c,3,dash)
    for(const [a,b] of pts){dot(a,b,5,bg);dot(a,b,3.7,c)}
    text(818,y(vs.at(-1))+5,label+'  '+signed(vs.at(-1)),16,c,'start',600,true)
  }
  text(39,383,'EXIT EFFECT   /   USD',13,faint,'start',600,true)
  line(85,z(0),791,z(0),faint)
  for(const r of rows){
    const value=dollars(r.exitEffectMicroUSD), a=x(r.slot), b=z(value)
    const c=value>0?mint:coral
    if(value){
      rect(a-15,Math.min(z(0),b),30,Math.abs(b-z(0)),c,2)
      text(a,b+(value>0?-9:19),signed(value),14,c,'middle',600,true)
    }else dot(a,z(0),2.6,faint)
    text(a,542,r.slot,14,muted,'middle',400,true)
  }
  text(38,542,'SLOT',13,faint,'start',600,true)
  text(818,443,'Total effect',15,muted)
  text(818,475,signed(rows.reduce((a,b)=>a+Number(b.exitEffectMicroUSD),0)/1e6),25,ink,'start',650,true)
  return p.finish()
}

function quorum({cells}) {
  const p=panel('03','QUORUM INTERSECTION','Which thresholds tolerate one faulty observer?',
    'Cells count quorum pairs with no honest intersection, summed over all fault sets of size zero or one.',560)
  const {text,rect,line}=p
  const x=q=>108+(q-1)*76, y=n=>194+(n-2)*46
  text(109,153,'VOTES REQUIRED  /  q',13,faint,'start',600,true)
  text(42,180,'n',16,ink,'start',600,true)
  for(let i=1;i<=8;i++)text(x(i)+35,180,i,15,ink,'middle',600,true)
  for(let n=2;n<=8;n++)text(49,y(n)+26,n,16,ink,'middle',600,true)
  for(const {n,q,conflicts,available} of cells){
    const c=conflicts?coral:available?mint:blue
    const fill=conflicts?'#45292d':available?'#123e3b':'#242f4c'
    const selected=n===4 && q===3
    if(selected)rect(x(q)-2,y(n)-2,74,44,mint,6)
    rect(x(q),y(n),70,40,fill,4)
    text(x(q)+35,y(n)+25,count(conflicts),14,c,'middle',600,true)
  }
  line(734,175,734,510)
  for(const [i,c,t,s] of [[0,coral,'Conflicts possible','No safety guarantee'],[1,blue,'All votes required','One silence can stall'],[2,mint,'Safe and available','If others agree in time']]){
    const b=205+i*77
    rect(761,b-11,10,10,c,2)
    text(781,b,t,15,c,'start',600)
    text(781,b+23,s,14,muted)
  }
  text(761,451,'3 OF 4',13,mint,'start',600,true)
  const target=cells.find(c=>c.n===4 && c.q===3)
  text(761,486,target.conflicts+' / '+target.branches,26,ink,'start',650,true)
  text(761,510,'conflicting cases',14,muted)
  text(38,538,'n  =  registered observers',14,muted,'start',400,true)
  return p.finish()
}

function compute({timings,raw}) {
  const p=panel('04','COMPUTE','What does independent verification cost?',
    `Median wall time and p10 to p90 over ${raw.repetitions} samples per point. Both axes use logarithmic scales.`,526)
  const {path,line,text,dot}=p
  const x=n=>scale(2,10,93,738)(Math.log2(n)), y=ms=>scale(0,3,408,175)(Math.log10(ms))
  text(39,149,'MILLISECONDS',13,faint,'start',600,true)
  for(const tick of [1,3,10,30,100,300,1000]) {
    line(93,y(tick),738,y(tick))
    text(76,y(tick)+5,count(tick),14,muted,'end',400,true)
  }
  for(const n of raw.points.map(d=>d.count)){
    line(x(n),175,x(n),408,rule,1,'2 5')
    text(x(n),435,count(n),14,muted,'middle',400,true)
  }
  for(const [mode,c,title,dash] of [['witnessed',mint,'Three journals',''],['base',blue,'Base','6 5']]){
    const series=timings.filter(t=>t.mode===mode)
    const pts=series.map(t=>[x(t.slots),y(t.medianNs/1e6)])
    path(pts,c,2.7,dash)
    for(const [i,t] of series.entries()){
      const [a,b]=pts[i]
      const lo=y(t.p10Ns/1e6), hi=y(t.p90Ns/1e6)
      line(a,lo,a,hi,c,2)
      line(a-5,lo,a+5,lo,c,1.5)
      line(a-5,hi,a+5,hi,c,1.5)
      dot(a,b,3,c)
    }
    const last=series.at(-1), b=mode==='base'?280:183
    line(746,y(last.medianNs/1e6),786,b-5,c,1.2)
    text(802,b,title,16,c,'start',600)
    text(802,b+29,(last.medianNs/1e6).toFixed(1)+' ms',20,ink,'start',600,true)
  }
  text(960,435,'SLOTS',13,faint,'end',600,true)
  line(38,460,962,460)
  text(39,496,raw.cpu+'    /    Node '+raw.node,15,muted)
  text(960,496,'Canonical decoding + cryptography + replay',15,muted,'end')
  return p.finish()
}

function bits({bounds}) {
  const p=panel('05','INTEGER SOUNDNESS','A 64-bit accumulator is too narrow',
    'Conservative signed widths at the current input limits. The final column shows the slack to 80 bits.',454)
  const {text,rect,line}=p
  const x=scale(0,80,282,876)
  const labels=['Leg notional','Fee dividend','Fee per leg','Single slot','Cumulative path','Pairwise contrast','Three contrast terms']
  for(const i of [0,16,32,48,64,80]){
    text(x(i),159,i,14,i===64?gold:muted,'middle',500,true)
    line(x(i),170,x(i),424,rule)
  }
  text(958,159,'FREE',12,faint,'end',600,true)
  bounds.forEach(({signedBits:k},i)=>{
    const y=188+37*i
    text(40,y+6,labels[i],16,ink)
    rect(x(0),y-10,x(80)-x(0),20,rule,3)
    rect(x(0),y-10,x(k)-x(0),20,k>64?blue:mint,3)
    text(x(k)-9,y+5,k,14,bg,'end',700,true)
    text(958,y+5,80-k,15,muted,'end',500,true)
  })
  line(x(64),170,x(64),424,gold,2,'4 4')
  return p.finish()
}

export const plots = {histogram,paths,quorum,compute,bits}
