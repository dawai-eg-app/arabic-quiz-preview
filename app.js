(function(){
  const QS = (window.NAHW_QUESTIONS||[]);
  const ES = (window.NAHW_ESSAY||[]);
  const app = document.getElementById('app');
  let state = {items:[], i:0, correct:0, wrong:[], filter:null};

  const LET=['أ','ب','ج','د','هـ'];
  const AR='٠١٢٣٤٥٦٧٨٩';
  function ar(n){ return String(n).replace(/[0-9]/g,c=>AR[+c]); }
  function warn(q){
    return /مصحَّح/.test(q.src||'') || /مطبوع فيه اختياران|تعديل على الطبعة|مفتاح الكتاب اختار/.test(q.explain||'');
  }
  function splitUnit(u){
    const i = u.search(/[:—]/);
    if(i<0) return {big:u, name:u};
    const big = u.slice(0,i).trim();
    const name = u.slice(i+1).replace(/^\s*—?\s*/,'').trim();
    return {big, name: name||big};
  }
  const UNITS = [...new Set(QS.map(q=>q.unit))];

  function markUL(text,list){
    if(!list||!list.length) return text;
    let out=text;
    list.forEach(w=>{
      let from=0;
      while(true){
        const idx=out.indexOf(w,from);
        if(idx<0) return;
        const open=out.lastIndexOf('<u class="ul">',idx);
        const close=out.lastIndexOf('</u>',idx);
        if(open>close){ from=idx+w.length; continue; }
        out=out.slice(0,idx)+'<u class="ul">'+w+'</u>'+out.slice(idx+w.length);
        return;
      }
    });
    return out;
  }
  function shuffle(a){ a=a.slice(); for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; }

  function home(){
    const warnN = QS.filter(warn).length;
    app.innerHTML = `
      <div class="card center">
        <div class="badge">${ar(QS.length)} سؤال اختيار من متعدد · ${ar(ES.length)} مقالي</div>
        <div style="height:14px"></div>
        <button class="primary" id="goLessons">قايمة الدروس</button>
        <div style="height:10px"></div>
        <button class="primary ghost" id="goEssay" style="width:100%">الأسئلة المقالية (${ar(ES.length)})</button>
      </div>
      <div class="card">
        <label>الوحدة</label>
        <select id="unit"><option value="">كل الوحدات</option>${UNITS.map(u=>`<option value="${u}">${u}</option>`).join('')}</select>
        <div style="height:10px"></div>
        <label>عدد الأسئلة</label>
        <select id="count"><option value="10">١٠ أسئلة</option><option value="20">٢٠ سؤالًا</option><option value="0">كل الأسئلة</option></select>
        <div style="height:16px"></div>
        <button class="primary" id="start">ابدأ تدريب سريع</button>
      </div>
      <div class="card" style="font-size:13px;color:#6b7280">
        كل سؤال مكتوب عليه مصدره ورقم صفحته في كتاب الامتحان ومفتاحه.
        ${warnN?`<br><span class="warnchip">⚠️ ${ar(warnN)}</span> أسئلة فيها خلاف مع الطبعة موضّح في شرحها.`:''}
      </div>`;
    app.querySelector('#start').onclick=()=>{
      const u=app.querySelector('#unit').value, n=parseInt(app.querySelector('#count').value,10);
      startQuiz(QS.filter(q=>!u||q.unit===u), n);
    };
    app.querySelector('#goLessons').onclick=lessons;
    app.querySelector('#goEssay').onclick=essayList;
  }

  function lessons(){
    const groups={};
    UNITS.forEach(u=>{const s=splitUnit(u);(groups[s.big]=groups[s.big]||[]).push({unit:u,name:s.name,n:QS.filter(q=>q.unit===u).length});});
    app.innerHTML = `
      <div class="card">
        <h3 style="margin:0 0 10px;font-size:17px">قايمة الدروس</h3>
        ${Object.entries(groups).map(([big,items])=>`
          <div class="ugrp">${big}</div>
          ${items.map(it=>`<button class="lrow" data-u="${it.unit}"><span>${it.name}</span><span class="lnum">${ar(it.n)}</span></button>`).join('')}
        `).join('')}
        <div style="height:8px"></div>
        <button class="ghost" id="back" style="width:100%">رجوع</button>
      </div>`;
    app.querySelectorAll('.lrow').forEach(b=>b.onclick=()=>{
      const u=b.dataset.u; const n=QS.filter(q=>q.unit===u).length;
      startQuiz(QS.filter(q=>q.unit===u), n);
    });
    app.querySelector('#back').onclick=home;
  }

  function essayList(){
    app.innerHTML = `
      <div class="card">
        <h3 style="margin:0 0 4px;font-size:17px">الأسئلة المقالية</h3>
        <div style="font-size:13px;color:#6b7280;margin-bottom:12px">${ar(ES.length)} أسئلة بإجابات نموذجية موضّح مصدرها. اضغط «اعرض الإجابة» بعد ما تحل.</div>
        ${ES.map((e,i)=>`
          <div class="ecard">
            <div class="emeta">${e.source||''}</div>
            <div class="eq">${markUL(e.q,e.underline)}</div>
            ${e.underline&&e.underline.length?`<div class="ulnote">الكلمات التي تحتها خط: ${e.underline.join(' — ')}</div>`:''}
            <button class="ghost ansbtn" data-i="${i}">اعرض الإجابة</button>
            <div class="eans" id="ea${i}" style="display:none"><b>${e.src==='مفتاح الكتاب'?'إجابة المفتاح':'إجابة نموذجية (حلّنا)'}:</b><br>${(e.answer||'').replace(/\n/g,'<br>')}</div>
          </div>`).join('')}
        <button class="ghost" id="back" style="width:100%">رجوع</button>
      </div>`;
    app.querySelectorAll('.ansbtn').forEach(b=>b.onclick=()=>{
      const d=app.querySelector('#ea'+b.dataset.i); d.style.display = d.style.display==='none'?'block':'none';
      b.textContent = d.style.display==='none'?'اعرض الإجابة':'اخفِ الإجابة';
    });
    app.querySelector('#back').onclick=home;
  }

  function startQuiz(pool,n){
    pool=shuffle(pool); if(n>0) pool=pool.slice(0,n);
    if(!pool.length){ alert('مفيش أسئلة بالفلتر ده'); return; }
    state={items:pool,i:0,correct:0,wrong:[]};
    render();
  }

  function render(){
    const q=state.items[state.i];
    const pct=(state.i/state.items.length)*100;
    app.innerHTML=`
      <div class="progress"><i style="width:${pct}%"></i></div>
      <div class="card">
        <div class="qmeta"><span>سؤال ${ar(state.i+1)} من ${ar(state.items.length)}</span><span>${splitUnit(q.unit).name}</span></div>
        ${warn(q)?`<div class="warnchip" style="margin-bottom:8px">⚠️ تنبيه: في خلاف مع الطبعة موضّح في الشرح</div>`:''}
        <p class="qtext">${markUL(q.q,q.underline)}</p>
        ${q.underline&&q.underline.length?`<div class="ulnote">الكلمات التي تحتها خط: ${q.underline.join(' — ')}</div>`:''}
        <div id="opts">${q.options.map((o,i)=>`<button class="opt" data-i="${i}">${LET[i]}) ${o}</button>`).join('')}</div>
        <div class="exp" id="exp"><b>الإجابة: ${LET[q.answer]}</b><br>${q.explain||''}<div class="src">المصدر: ${q.source} · ${q.src}</div></div>
        <div style="height:10px"></div>
        <button class="primary" id="next" style="display:none">التالي</button>
      </div>`;
    const btns=[...app.querySelectorAll('.opt')];
    btns.forEach(b=>b.onclick=()=>{
      const pick=parseInt(b.dataset.i,10);
      btns.forEach(x=>x.disabled=true);
      btns[q.answer].classList.add('correct');
      if(pick!==q.answer){ b.classList.add('wrong'); state.wrong.push(q); } else state.correct++;
      app.querySelector('#exp').classList.add('show');
      const nx=app.querySelector('#next'); nx.style.display='block';
      nx.textContent = state.i===state.items.length-1?'النتيجة':'التالي';
      nx.onclick=()=>{ if(state.i===state.items.length-1) result(); else { state.i++; render(); } };
    });
  }

  function result(){
    const total=state.items.length, pct=Math.round(state.correct/total*100);
    const grade = pct>=90?'ممتاز':pct>=75?'جيد جدًا':pct>=60?'جيد':'محتاج مراجعة';
    app.innerHTML=`
      <div class="card center">
        <div class="big">${ar(state.correct)}/${ar(total)}</div>
        <div style="font-size:18px;margin:6px 0">${grade}</div>
        <div style="color:#6b7280;font-size:14px">${ar(pct)}٪ إجابات صحيحة</div>
        <div style="height:14px"></div>
        <button class="primary" id="again">جولة جديدة</button>
      </div>
      ${state.wrong.length?`<div class="card"><h3 style="margin-top:0;font-size:16px">أخطائي (${ar(state.wrong.length)})</h3>
      <ul class="review">${state.wrong.map(q=>`<li>${warn(q)?'⚠️ ':''}<b>${markUL(q.q,q.underline)}</b><br>الصح: ${q.options[q.answer]}<br><span style="color:#6b7280">${q.source}</span></li>`).join('')}</ul></div>`:''}`;
    app.querySelector('#again').onclick=home;
  }

  home();
  const h=(location.hash||'').replace(/^#/,'');
  if(h==='lessons') lessons();
  else if(h==='essay') essayList();
  else if(h==='result'){ state={items:QS.slice(0,10),i:9,correct:7,wrong:[QS[3],QS[5],QS[7]]}; result(); }
  else if(h.startsWith('q/')){ const id=h.slice(2); const it=QS.filter(q=>q.id===id); if(it.length){ state={items:it,i:0,correct:0,wrong:[]}; render(); } }
  if('serviceWorker' in navigator){ navigator.serviceWorker.register('sw.js').catch(()=>{}); }
  window.__nahw={QS,ES,get state(){return state;},set state(v){state=v;},render,result,home,lessons,essayList,startQuiz,warn};
})();
