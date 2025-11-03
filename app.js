(function(){
  const DAY_NAMES = {1:'Mon',2:'Tue',3:'Wed',4:'Thu',5:'Fri',6:'Sat',7:'Sun'};

  const store = {
    key: 'crs_data_v1',
    load(){
      const raw = localStorage.getItem(this.key);
      if(!raw) return null;
      try { return JSON.parse(raw); } catch { return null; }
    },
    save(data){ localStorage.setItem(this.key, JSON.stringify(data)); },
    reset(){ localStorage.removeItem(this.key); }
  };

  const seed = () => ({
    users: [
      {id:1,name:'Admin',email:'admin@uni.edu',password:'admin123',role:'admin'},
      {id:2,name:'Taylor Teacher',email:'taylor@uni.edu',password:'teacher123',role:'teacher'},
      {id:3,name:'Sam Student',email:'sam@uni.edu',password:'student123',role:'student'}
    ],
    courses: [
      {id:1,code:'CS101',title:'Intro to CS',creditHours:3},
      {id:2,code:'MATH201',title:'Discrete Math',creditHours:3},
      {id:3,code:'ENG150',title:'Academic Writing',creditHours:2}
    ],
    sections: [
      {id:1,courseId:1,teacherId:2,dayOfWeek:1,startTime:'09:00',endTime:'10:15',room:'A101'},
      {id:2,courseId:2,teacherId:2,dayOfWeek:3,startTime:'11:00',endTime:'12:15',room:'B202'},
      {id:3,courseId:3,teacherId:2,dayOfWeek:5,startTime:'14:00',endTime:'15:15',room:'C303'}
    ],
    enrollments: [
      {id:1,studentId:3,sectionId:1}
    ],
    currentUser: null,
    nextIds: { user:4, course:4, section:4, enrollment:2 }
  });

  const db = {
    data: null,
    init(){ this.data = store.load() || seed(); store.save(this.data); },
    save(){ store.save(this.data); },
    reset(){ store.reset(); this.init(); },
    // Users
    addUser(u){ u.id=this.data.nextIds.user++; this.data.users.push(u); this.save(); return u; },
    deleteUser(id){ this.data.users = this.data.users.filter(u=>u.id!==id); this.save(); },
    findUserByEmail(email){ return this.data.users.find(u=>u.email.toLowerCase()===email.toLowerCase()); },
    // Courses
    addCourse(c){ c.id=this.data.nextIds.course++; this.data.courses.push(c); this.save(); return c; },
    deleteCourse(id){ this.data.courses = this.data.courses.filter(c=>c.id!==id); this.data.sections = this.data.sections.filter(s=>s.courseId!==id); this.save(); },
    // Sections
    addSection(s){ s.id=this.data.nextIds.section++; this.data.sections.push(s); this.save(); return s; },
    deleteSection(id){ this.data.sections = this.data.sections.filter(s=>s.id!==id); this.data.enrollments = this.data.enrollments.filter(e=>e.sectionId!==id); this.save(); },
    // Enrollments
    enroll(studentId, sectionId){
      if(this.data.enrollments.some(e=>e.studentId===studentId && e.sectionId===sectionId)) return;
      this.data.enrollments.push({id:this.data.nextIds.enrollment++, studentId, sectionId}); this.save();
    },
    unenroll(studentId, sectionId){
      this.data.enrollments = this.data.enrollments.filter(e=>!(e.studentId===studentId && e.sectionId===sectionId)); this.save();
    }
  };

  const qs = (sel) => document.querySelector(sel);
  const el = (tag, cls) => { const e=document.createElement(tag); if(cls) e.className=cls; return e; };

  const state = { view: 'login' };

  function setView(view){
    state.view = view;
    // toggle nav
    const loggedIn = !!db.data.currentUser;
    qs('#nav').classList.toggle('hidden', !loggedIn);
    qs('#navStudent').classList.toggle('hidden', !(loggedIn && db.data.currentUser.role==='student'));
    qs('#navTeacher').classList.toggle('hidden', !(loggedIn && db.data.currentUser.role==='teacher'));
    qs('#navAdmin').classList.toggle('hidden', !(loggedIn && db.data.currentUser.role==='admin'));
    qs('#roleBadge').textContent = loggedIn ? db.data.currentUser.role.toUpperCase() : '';

    // toggle views
    qs('#viewLogin').classList.toggle('hidden', view!=='login');
    qs('#viewStudent').classList.toggle('hidden', view!=='student');
    qs('#viewTeacher').classList.toggle('hidden', view!=='teacher');
    qs('#viewAdmin').classList.toggle('hidden', view!=='admin');

    if(view==='student') renderStudent();
    if(view==='teacher') renderTeacher();
    if(view==='admin') renderAdmin();
  }

  // Auth
  function login(email, password){
    const user = db.findUserByEmail(email);
    if(!user || user.password !== password) return false;
    db.data.currentUser = { id:user.id, name:user.name, role:user.role, email:user.email };
    db.save();
    return true;
  }
  function logout(){ db.data.currentUser = null; db.save(); setView('login'); }

  // Student view
  function renderStudent(){
    const userId = db.data.currentUser.id;
    const catalog = db.data.sections.map(s=>({
      sectionId: s.id,
      course: db.data.courses.find(c=>c.id===s.courseId),
      teacher: db.data.users.find(u=>u.id===s.teacherId),
      day: s.dayOfWeek, start:s.startTime, end:s.endTime, room:s.room
    }));
    const enrolled = new Set(db.data.enrollments.filter(e=>e.studentId===userId).map(e=>e.sectionId));

    const list = qs('#catalogList'); list.innerHTML='';
    catalog.forEach(item=>{
      const row = el('div','row');
      const left = el('div');
      left.innerHTML = `<strong>${item.course.code}</strong> ${item.course.title}<br><small>${DAY_NAMES[item.day]} ${item.start}-${item.end} · ${item.room} · ${item.teacher.name}</small>`;
      const btn = el('button', enrolled.has(item.sectionId) ? 'secondary' : 'primary');
      btn.textContent = enrolled.has(item.sectionId) ? 'Unenroll' : 'Enroll';
      btn.addEventListener('click', ()=>{
        if(enrolled.has(item.sectionId)) db.unenroll(userId, item.sectionId); else db.enroll(userId, item.sectionId);
        renderStudent();
      });
      row.append(left, btn); list.append(row);
    });

    renderTimetable(userId);
  }

  function renderTimetable(studentId){
    const items = db.data.enrollments.filter(e=>e.studentId===studentId).map(e=>{
      const s = db.data.sections.find(x=>x.id===e.sectionId);
      const c = db.data.courses.find(x=>x.id===s.courseId);
      const t = db.data.users.find(x=>x.id===s.teacherId);
      return { day:s.dayOfWeek, start:s.startTime, end:s.endTime, course:c.code, title:c.title, room:s.room, teacher:t.name };
    });
    items.sort((a,b)=> a.day-b.day || a.start.localeCompare(b.start));
    const wrap = qs('#timetable');
    if(items.length===0){ wrap.innerHTML='<p>No classes enrolled.</p>'; return; }
    const table = el('table');
    table.innerHTML = '<thead><tr><th>Day</th><th>Time</th><th>Course</th><th>Title</th><th>Room</th><th>Teacher</th></tr></thead>';
    const tb = el('tbody');
    items.forEach(i=>{
      const tr = el('tr');
      tr.innerHTML = `<td>${DAY_NAMES[i.day]}</td><td>${i.start} - ${i.end}</td><td>${i.course}</td><td>${i.title}</td><td>${i.room||''}</td><td>${i.teacher}</td>`;
      tb.append(tr);
    });
    table.append(tb); wrap.innerHTML=''; wrap.append(table);
  }

  // Teacher view
  function renderTeacher(){
    const teacherId = db.data.currentUser.id;
    const sections = db.data.sections.filter(s=>s.teacherId===teacherId).map(s=>({
      sectionId:s.id,
      course: db.data.courses.find(c=>c.id===s.courseId),
      day:s.dayOfWeek,start:s.startTime,end:s.endTime,room:s.room
    }));
    const list = qs('#teacherSections'); list.innerHTML='';
    sections.forEach(sec=>{
      const row = el('div','row');
      row.innerHTML = `<div><strong>${sec.course.code}</strong> ${sec.course.title}<br><small>${DAY_NAMES[sec.day]} ${sec.start}-${sec.end} · ${sec.room||''}</small></div>`;
      const btn = el('button','secondary'); btn.textContent='View Students';
      btn.addEventListener('click', ()=> renderSectionStudents(sec.sectionId));
      row.append(btn); list.append(row);
    });
    qs('#sectionStudents').innerHTML='<p>Select a section to view students.</p>';
  }
  function renderSectionStudents(sectionId){
    const students = db.data.enrollments.filter(e=>e.sectionId===sectionId).map(e=> db.data.users.find(u=>u.id===e.studentId));
    const list = qs('#sectionStudents'); list.innerHTML='';
    if(students.length===0){ list.innerHTML='<p>No students enrolled.</p>'; return; }
    students.sort((a,b)=> a.name.localeCompare(b.name));
    students.forEach(s=>{
      const row = el('div','row');
      row.innerHTML = `<div><strong>${s.name}</strong><br><small>${s.email}</small></div>`;
      list.append(row);
    });
  }

  // Admin view
  function renderAdmin(){
    // Users
    const usersList = qs('#usersList'); usersList.innerHTML='';
    db.data.users.forEach(u=>{
      const row = el('div','row');
      row.innerHTML = `<div><strong>${u.name}</strong> <span class="badge">${u.role}</span><br><small>${u.email}</small></div>`;
      if(u.id!==db.data.currentUser.id){
        const del = el('button','danger'); del.textContent='Delete';
        del.addEventListener('click', ()=>{ db.deleteUser(u.id); renderAdmin(); });
        row.append(del);
      }
      usersList.append(row);
    });
    // Courses
    const coursesList = qs('#coursesList'); coursesList.innerHTML='';
    db.data.courses.forEach(c=>{
      const row = el('div','row');
      row.innerHTML = `<div><strong>${c.code}</strong> ${c.title} <small>${c.creditHours} credits</small></div>`;
      const del = el('button','danger'); del.textContent='Delete';
      del.addEventListener('click', ()=>{ db.deleteCourse(c.id); renderAdmin(); });
      row.append(del); coursesList.append(row);
    });
    // Sections
    const sectionsList = qs('#sectionsList'); sectionsList.innerHTML='';
    db.data.sections.forEach(s=>{
      const c = db.data.courses.find(x=>x.id===s.courseId);
      const t = db.data.users.find(x=>x.id===s.teacherId);
      const row = el('div','row');
      row.innerHTML = `<div><strong>${c.code}</strong> ${c.title}<br><small>${DAY_NAMES[s.dayOfWeek]} ${s.startTime}-${s.endTime} · ${s.room||''} · ${t?.name||'—'}</small></div>`;
      const del = el('button','danger'); del.textContent='Delete';
      del.addEventListener('click', ()=>{ db.deleteSection(s.id); renderAdmin(); });
      row.append(del); sectionsList.append(row);
    });
    // Populate selects
    const courseSel = qs('#sectionCourse'); courseSel.innerHTML = db.data.courses.map(c=>`<option value="${c.id}">${c.code} - ${c.title}</option>`).join('');
    const teacherSel = qs('#sectionTeacher'); teacherSel.innerHTML = db.data.users.filter(u=>u.role==='teacher').map(u=>`<option value="${u.id}">${u.name}</option>`).join('');
  }

  // Wire events
  function bindEvents(){
    // login
    qs('#loginForm').addEventListener('submit', (e)=>{
      e.preventDefault();
      const ok = login(qs('#loginEmail').value, qs('#loginPassword').value);
      if(!ok){ alert('Invalid credentials'); return; }
      const role = db.data.currentUser.role;
      setView(role);
    });
    // nav
    qs('#navStudent').addEventListener('click', ()=> setView('student'));
    qs('#navTeacher').addEventListener('click', ()=> setView('teacher'));
    qs('#navAdmin').addEventListener('click', ()=> setView('admin'));
    qs('#logoutBtn').addEventListener('click', logout);
    qs('#resetData').addEventListener('click', ()=>{ if(confirm('Reset demo data?')){ db.reset(); setView('login'); } });

    // admin forms
    qs('#createUserForm').addEventListener('submit', (e)=>{
      e.preventDefault();
      const name=qs('#userName').value.trim();
      const email=qs('#userEmail').value.trim();
      const password=qs('#userPassword').value.trim();
      const role=qs('#userRole').value;
      if(!name||!email||!password) return;
      if(db.findUserByEmail(email)) { alert('Email already exists'); return; }
      db.addUser({name,email,password,role});
      e.target.reset(); renderAdmin();
    });
    qs('#createCourseForm').addEventListener('submit', (e)=>{
      e.preventDefault();
      const code=qs('#courseCode').value.trim();
      const title=qs('#courseTitle').value.trim();
      const creditHours=parseInt(qs('#courseCredits').value,10)||3;
      if(!code||!title) return; db.addCourse({code,title,creditHours}); e.target.reset(); renderAdmin();
    });
    qs('#createSectionForm').addEventListener('submit', (e)=>{
      e.preventDefault();
      const courseId=parseInt(qs('#sectionCourse').value,10);
      const teacherId=parseInt(qs('#sectionTeacher').value,10);
      const dayOfWeek=parseInt(qs('#sectionDay').value,10);
      const startTime=qs('#sectionStart').value; const endTime=qs('#sectionEnd').value; const room=qs('#sectionRoom').value.trim();
      if(!courseId||!teacherId||!dayOfWeek||!startTime||!endTime) return;
      db.addSection({courseId,teacherId,dayOfWeek,startTime,endTime,room}); e.target.reset(); renderAdmin();
    });
  }

  function boot(){
    db.init();
    bindEvents();
    if(db.data.currentUser){ setView(db.data.currentUser.role); } else { setView('login'); }
  }

  window.App = { init: boot };
})();


