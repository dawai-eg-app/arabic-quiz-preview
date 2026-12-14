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

  function markUL(text,list,occurrences){
    if(!list?.length) return text;
    const spans=[];
    list.forEach((w,i)=>{
      let pos=0, idx, count=0;
      while ((idx=text.indexOf(w,pos))>=0) {
        pos=idx+w.length;
        count++;
        if(occurrences?.[i] && count!==occurrences[i]) continue;
        if(spans.some(([a,b])=>idx<b && pos>a)) continue;
        spans.push([idx,pos]);
        break;
      }
    });
    let out=text;
    for(const [a,b] of spans.sort((x,y)=>y[0]-x[0])) out=out.slice(0,a)+'<u class="ul">'+out.slice(a,b)+'</u>'+out.slice(b);
    return out;
  }
  function essayNote(e){ return e.note?`<div class="src">توضيح: ${e.note}</div>`:''; }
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
        <label for="unit">الوحدة أو الدرس</label>
        <select id="unit"><option value="">كل الوحدات</option>${UNITS.map(u=>`<option value="${u}">${u}</option>`).join('')}</select>
        <div style="height:10px"></div>
        <label for="mode">نوع الجولة</label>
        <select id="mode"><option value="balanced">تقييم متوازن (٥٠٪ اختياري + ٥٠٪ مقالي)</option><option value="practice">تدريب اختياري فقط</option></select>
        <div id="mode-note" class="small muted" aria-live="polite"></div>
        <div style="height:10px"></div>
        <label for="count">عدد أسئلة الاختياري</label>
        <select id="count"><option value="10">١٠ أسئلة</option><option value="20">٢٠ سؤالًا</option><option value="0">كل الأسئلة</option></select>
        <div style="height:16px"></div>
        <button class="primary" id="start">ابدأ الجولة</button>
      </div>
      <div class="card" style="font-size:13px;color:#6b7280">
        كل سؤال مكتوب عليه مصدره ورقم صفحته في كتاب الامتحان ومفتاحه.
        ${warnN?`<br><span class="warnchip">⚠️ ${ar(warnN)}</span> أسئلة فيها خلاف مع الطبعة موضّح في شرحها.`:''}
      </div>`;
    const mode=app.querySelector('#mode'), unit=app.querySelector('#unit'), balanced=mode.options[0];
    function showModes(){
      const hasEssay=ES.some(e=>!unit.value||e.unit===unit.value);
      balanced.disabled=!hasEssay;
      if(!hasEssay) mode.value='practice';
      app.querySelector('#mode-note').textContent=hasEssay
        ? 'في التقييم المتوازن، الاختياري يُصحَّح آليًا والمقالي بتقييمك بعد مقارنة إجابتك بالنموذج.'
        : 'الدرس ده مفيهوش مقالي في البنك حاليًا؛ الجولة هنا تدريب اختياري فقط.';
    }
    unit.onchange=()=>{mode.value='balanced';showModes();};
    showModes();
    app.querySelector('#start').onclick=()=>{
      const u=app.querySelector('#unit').value, n=parseInt(app.querySelector('#count').value,10);
      startQuiz(QS.filter(q=>!u||q.unit===u), n, mode.value==='balanced'?ES.filter(e=>!u||e.unit===u):[]);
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
        <p class="small muted">اختار درسًا للتدريب الاختياري. للتقييم المتوازن، اختار الدرس من الصفحة الرئيسية.</p>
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
            <div class="eq">${markUL(e.q,e.underline,e.underlineOccurrence)}</div>
            ${e.underline&&e.underline.length?`<div class="ulnote">الكلمات التي تحتها خط: ${e.underline.join(' — ')}</div>`:''}
            <button class="ghost ansbtn" data-i="${i}">اعرض الإجابة</button>
            <div class="eans" id="ea${i}" style="display:none"><b>${e.src==='مفتاح الكتاب'?'إجابة المفتاح':'إجابة نموذجية (حلّنا)'}:</b><br>${(e.answer||'').replace(/\n/g,'<br>')}${essayNote(e)}</div>
          </div>`).join('')}
        <button class="ghost" id="back" style="width:100%">رجوع</button>
      </div>`;
    app.querySelectorAll('.ansbtn').forEach(b=>b.onclick=()=>{
      const d=app.querySelector('#ea'+b.dataset.i); d.style.display = d.style.display==='none'?'block':'none';
      b.textContent = d.style.display==='none'?'اعرض الإجابة':'اخفِ الإجابة';
    });
    app.querySelector('#back').onclick=home;
  }

  function startQuiz(pool,n,essay=[]){
    pool=shuffle(pool); if(n>0) pool=pool.slice(0,n);
    if(!pool.length){ alert('مفيش أسئلة بالفلتر ده'); return; }
    const essays=shuffle(essay);
    state={items:pool,i:0,correct:0,wrong:[],essay:n>0?essays.slice(0,n):essays,essayIndex:0,essayPoints:0};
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
        ${q.flag?`<div class="warnchip" style="margin-bottom:8px">🔀 ${q.flag}: الخيارات فيها أكثر من إجابة سليمة نحوًا، والشرح يوضح المقصود</div>`:''}
        <p class="qtext">${markUL(q.q,q.underline,q.underlineOccurrence)}</p>
        ${q.underline&&q.underline.length?`<div class="ulnote">الكلمات التي تحتها خط: ${q.underline.join(' — ')}</div>`:''}
        <div id="opts">${q.options.map((o,i)=>`<button class="opt" data-i="${i}">${LET[i]}) ${markUL(o,q.optionUnderline?.[i]?[q.optionUnderline[i]]:[])}</button>`).join('')}</div>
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
      nx.textContent = state.i===state.items.length-1?(state.essay?.length?'ابدأ المقالي':'النتيجة'):'التالي';
      nx.onclick=()=>{ if(state.i===state.items.length-1) { if(state.essay?.length) renderEssay(); else result(); } else { state.i++; render(); } };
    });
  }

  function renderEssay(){
    const e=state.essay[state.essayIndex];
    const i=state.essayIndex+1;
    app.innerHTML=`
      <div class="progress"><i style="width:${(i-1)/state.essay.length*100}%"></i></div>
      <div class="card">
        <div class="qmeta"><span>مقالي ${ar(i)} من ${ar(state.essay.length)}</span><span>تقييم ذاتي · وزن ٥٠٪</span></div>
        <p class="qtext">${markUL(e.q,e.underline,e.underlineOccurrence)}</p>
        <label for="essay-input">اكتب إجابتك هنا أو جاوب على ورقة</label>
        <textarea id="essay-input" rows="4" placeholder="إجابتك لا تُرسَل ولا تُصحَّح آليًا"></textarea>
        <button class="primary" id="reveal">اعرض نموذج الإجابة</button>
        <div id="essay-review" hidden>
          <div class="eans"><b>${e.src==='مفتاح الكتاب'?'إجابة المفتاح':'إجابة نموذجية (حلّنا)'}:</b><br>${e.answer.replace(/\n/g,'<br>')}${essayNote(e)}<div class="src">المصدر: ${e.source}</div></div>
          <h3 id="self-score-title">قارن إجابتك بالنموذج وقيّم نفسك</h3>
          <div class="self-scores" role="group" aria-labelledby="self-score-title">
            <button class="ghost" data-score="0">غير صحيحة</button>
            <button class="ghost" data-score="0.5">صحيحة جزئيًا</button>
            <button class="ghost" data-score="1">صحيحة بالكامل</button>
          </div>
        </div>
      </div>`;
    app.querySelector('#reveal').onclick=ev=>{
      app.querySelector('#essay-input').readOnly=true;
      ev.currentTarget.hidden=true;
      app.querySelector('#essay-review').hidden=false;
      app.querySelector('[data-score]').focus();
    };
    app.querySelectorAll('[data-score]').forEach(btn=>btn.onclick=()=>{
      state.essayPoints+=Number(btn.dataset.score);
      state.essayIndex++;
      if(state.essayIndex===state.essay.length) result(); else renderEssay();
    });
  }

  function result(){
    const total=state.items.length, pct=Math.round(state.correct/total*100);
    const mixed=Boolean(state.essay?.length);
    const complete=mixed && state.essayIndex===state.essay.length;
    const essayPct=complete ? state.essayPoints/state.essay.length : null;
    const score=complete ? Math.round(50*(state.correct/total+essayPct)) : pct;
    app.innerHTML=`
      <div class="card center">
        <h2 class="result-heading">${complete?'نتيجة التقييم المتوازن':'نتيجة التدريب الاختياري'}</h2>
        <div class="big">${ar(score)}٪</div>
        ${complete?`
          <div class="result-parts">
            <div><b>الاختياري</b><span>تصحيح آلي · وزن ٥٠٪</span><strong>${ar(state.correct)}/${ar(total)}</strong></div>
            <div><b>المقالي</b><span>تقييم ذاتي · وزن ٥٠٪</span><strong>${ar(Math.round(essayPct*100))}٪</strong></div>
          </div>
          <p class="small muted">النسبة النهائية تجمع النصف الآلي والنصف اللي قيّمته بنفسك. التطبيق ما صحّحش إجابتك المقالية.</p>`:
          `<p class="small muted">${ar(state.correct)} من ${ar(total)} في الاختياري، بتصحيح آلي. المقالي غير داخل في النتيجة دي.</p>`}
        <button class="primary" id="again">جولة جديدة</button>
      </div>
      ${state.wrong.length?`<div class="card"><h3 style="margin-top:0;font-size:16px">أخطائي (${ar(state.wrong.length)})</h3>
      <ul class="review">${state.wrong.map(q=>`<li>${warn(q)?'⚠️ ':''}<b>${markUL(q.q,q.underline,q.underlineOccurrence)}</b><br>الصح: ${q.options[q.answer]}<br><span style="color:#6b7280">${q.source}</span></li>`).join('')}</ul></div>`:''}`;
    app.querySelector('#again').onclick=home;
  }

  home();
  const h=(location.hash||'').replace(/^#/,'');
  if(h==='lessons') lessons();
  else if(h==='essay') essayList();
  else if(h.startsWith('q/')){ const id=h.slice(2); const it=QS.filter(q=>q.id===id); if(it.length){ state={items:it,i:0,correct:0,wrong:[]}; render(); } }
  if('serviceWorker' in navigator){ navigator.serviceWorker.register('sw.js').catch(()=>{}); }
  window.__nahw={QS,ES,get state(){return state;},set state(v){state=v;},render,result,home,lessons,essayList,startQuiz,warn};
})();
