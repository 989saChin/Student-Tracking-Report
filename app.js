// ---------- Elements ----------
const studentForm = document.getElementById('studentForm');
const studentsList = document.getElementById('studentsList');
const studentDetail = document.getElementById('studentDetail');
const searchInput = document.getElementById('searchInput');
const clearStorageBtn = document.getElementById('clearStorage');

let gradeChartInstance = null;

// ---------- Blank Templates ----------
const blankTest = (week) => ({ week, date: '', score: '', strong: '', weak: '', remarks: '' });
const blankInterview = (i) => ({ index: i, date: '', remarks: '' });
const blankAction = (i) => ({ index: i, area: '', steps: '', target: '' });

// ---------- Add Student ----------
studentForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = document.getElementById('studentName').value.trim();
  const course = document.getElementById('course').value.trim();
  if (!name || !course) return;

  db.collection('students').add({
    name,
    course,
    tests: [1,2,3,4].map(blankTest),
    interviews: [1,2].map(blankInterview),
    actions: [1,2,3,4].map(blankAction),
    strengths: '',
    improvements: ''
  }).then(() => {
    studentForm.reset();
    renderList();
  });
});

// ---------- Render Student List ----------
function renderList() {
  studentsList.innerHTML = '<p>Loading...</p>';
  db.collection('students').get().then(snapshot => {
    const students = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    const searchTerm = (searchInput.value || '').toLowerCase();
    const filtered = students.filter(s => s.name.toLowerCase().includes(searchTerm));
    if (!filtered.length) {
      studentsList.innerHTML = `<p class="text-gray-500">No students found.</p>`;
      return;
    }

    // Group students by course
    const grouped = {};
    filtered.forEach(s => {
      if (!grouped[s.course]) grouped[s.course] = [];
      grouped[s.course].push(s);
    });

    studentsList.innerHTML = Object.keys(grouped).map(course => `
      <div class="course-section">
        <h2 class="text-xl font-bold mb-3">${course}</h2>
        <div class="space-y-3">
          ${grouped[course].map(s => `
            <div class="bg-white shadow p-4 rounded flex justify-between items-center">
              <div>
                <h3 class="text-lg font-semibold">${s.name}</h3>
                <p class="text-gray-600">${s.course}</p>
              </div>
              <div class="flex gap-2">
                <button onclick="openStudent('${s.id}')" class="bg-green-600 text-white px-3 py-1 rounded">Open</button>
                <button onclick="downloadPDF('${s.id}')" class="bg-blue-600 text-white px-3 py-1 rounded">PDF</button>
                <button onclick="removeStudent('${s.id}')" class="bg-red-600 text-white px-3 py-1 rounded">Remove</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `).join('');
  });
}

// ---------- Open Student Detail ----------
function openStudent(id) {
  studentDetail.classList.remove('hidden');
  studentsList.classList.add('hidden');

  db.collection('students').doc(id).get().then(doc => {
    const s = doc.data();
    studentDetail.innerHTML = `
      <div class="bg-white shadow rounded p-4">
        <div class="flex justify-between items-center mb-4">
          <h2 class="text-2xl font-bold">${s.name} — ${s.course}</h2>
          <div class="flex gap-2">
            <button onclick="downloadPDF('${id}')" class="bg-blue-600 text-white px-3 py-2 rounded">Download PDF</button>
            <button onclick="backToList()" class="bg-gray-600 text-white px-3 py-2 rounded">Back</button>
          </div>
        </div>

        <!-- Weekly Tests -->
        <h3 class="text-xl font-semibold mt-4">Weekly Test Performance</h3>
        ${s.tests.map((t,i) => `
          <div id="week_${i}_${id}" class="border rounded p-3 mb-3">
            <h4 class="font-semibold">Week ${t.week}</h4>
            <div class="grid grid-cols-1 md:grid-cols-5 gap-2 mt-2">
              <input type="date" value="${t.date}" class="border p-1 week-date">
              <input type="number" value="${t.score}" class="border p-1 week-score" placeholder="Score">
              <input type="text" value="${t.strong}" class="border p-1 week-strong" placeholder="Strong Areas">
              <input type="text" value="${t.weak}" class="border p-1 week-weak" placeholder="Weak Areas">
              <input type="text" value="${t.remarks}" class="border p-1 week-remarks" placeholder="Remarks (G/A/B)">
            </div>
            <button onclick="saveWeekData('${id}', ${i})" class="bg-blue-600 text-white px-3 py-1 rounded mt-2">Save Week</button>
          </div>
        `).join('')}

        <!-- Mock Interviews -->
        <h3 class="text-xl font-semibold mt-6">Mock Interview Performance</h3>
        ${s.interviews.map((m,i) => `
          <div class="border rounded p-3 mb-3">
            <h4 class="font-semibold">Mock Interview ${i+1}</h4>
            <input type="date" value="${m.date}" class="border p-1 w-full" onchange="updateField('${id}','interviews',${i},'date',this.value)">
            <input type="text" value="${m.remarks}" class="border p-1 w-full mt-2" placeholder="Remarks" onchange="updateField('${id}','interviews',${i},'remarks',this.value)">
          </div>
        `).join('')}

        <!-- Action Plan -->
        <h3 class="text-xl font-semibold mt-6">Action Plan</h3>
        ${s.actions.map((a,i) => `
          <div class="border rounded p-3 mb-3">
            <h4 class="font-semibold">Action ${i+1}</h4>
            <input type="text" value="${a.area}" class="border p-1 w-full" placeholder="Area" onchange="updateField('${id}','actions',${i},'area',this.value)">
            <input type="text" value="${a.steps}" class="border p-1 w-full mt-2" placeholder="Steps" onchange="updateField('${id}','actions',${i},'steps',this.value)">
            <input type="date" value="${a.target}" class="border p-1 mt-2" onchange="updateField('${id}','actions',${i},'target',this.value)">
          </div>
        `).join('')}

        <!-- Grade Chart -->
        <div id="gradeChartContainer" class="mt-6 bg-white shadow p-4 rounded">
          <h3 class="text-xl font-semibold mb-2">Grade Progress (G top, B bottom)</h3>
          <canvas id="gradeChart" class="grade-chart-canvas"></canvas>
        </div>
      </div>
    `;
    drawGradeChart(id);
  });
}

function backToList() {
  studentDetail.classList.add('hidden');
  studentsList.classList.remove('hidden');
}

// ---------- Save Week ----------
function parseGrade(remarks){
  if (!remarks) return null;
  const r = remarks.trim().toUpperCase();
  if (r.startsWith('G')) return 3;
  if (r.startsWith('A')) return 2;
  if (r.startsWith('B')) return 1;
  return null;
}

function saveWeekData(studentId, weekIndex) {
  const weekBlock = document.getElementById(`week_${weekIndex}_${studentId}`);
  const date = weekBlock.querySelector('.week-date').value;
  const score = weekBlock.querySelector('.week-score').value;
  const strong = weekBlock.querySelector('.week-strong').value;
  const weak = weekBlock.querySelector('.week-weak').value;
  const remarks = weekBlock.querySelector('.week-remarks').value;

  const studentRef = db.collection('students').doc(studentId);
  studentRef.get().then(doc => {
    const data = doc.data();
    data.tests[weekIndex] = { week: weekIndex+1, date, score, strong, weak, remarks };
    studentRef.set(data).then(()=>drawGradeChart(studentId));
  });
}

// ---------- Chart ----------
function drawGradeChart(studentId){
  const canvas = document.getElementById('gradeChart');
  if(!canvas) return;
  canvas.width = canvas.offsetWidth;
  canvas.height = 320;

  db.collection('students').doc(studentId).get().then(doc => {
    const s = doc.data();
    const labels = s.tests.map(t=>`Week ${t.week}`);
    const data = s.tests.map(t=>parseGrade(t.remarks));

    if(gradeChartInstance) gradeChartInstance.destroy();
    const ctx = canvas.getContext('2d');
    gradeChartInstance = new Chart(ctx,{
      type:'line',
      data:{ labels, datasets:[{ label:'Grade', data, tension:0.3, borderWidth:2, pointRadius:6, borderColor:'#2563eb', backgroundColor:'rgba(37,99,235,0.08)' }] },
      options:{ responsive:false, maintainAspectRatio:false, scales:{ y:{min:0,max:3,ticks:{stepSize:1,callback:v=>v===3?'G':v===2?'A':v===1?'B':''},title:{display:true,text:'Grade'}}, x:{title:{display:true,text:'Weeks'}} }, plugins:{ legend:{display:false}, tooltip:{callbacks:{label:ctx=>{const v=ctx.parsed.y;return v===3?'G':v===2?'A':v===1?'B':'No grade';}}}} }
    });
  });
}

// ---------- Firebase Field Update ----------
function updateField(studentId, section, index, field, value){
  const ref = db.collection('students').doc(studentId);
  ref.get().then(doc=>{
    const data = doc.data();
    data[section][index][field] = value;
    ref.set(data);
  });
}

// ---------- Remove Student ----------
function removeStudent(id){
  if(!confirm('Remove student?')) return;
  db.collection('students').doc(id).delete().then(renderList);
}

// ---------- Download PDF ----------
async function downloadPDF(studentId) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF("p", "pt", "a4");

  const studentRef = await db.collection('students').doc(studentId).get();
  const s = studentRef.data();

  const pdfContent = document.createElement("div");
  pdfContent.style.width = "600px";
  pdfContent.style.padding = "20px";
  pdfContent.style.background = "#fff";
  pdfContent.innerHTML = `
    <h2 style="font-size:18px;font-weight:bold;">${s.name} — ${s.course}</h2>
    <h3 style="margin-top:10px;">Weekly Tests</h3>
    <ul>
      ${s.tests.map(t => `<li>Week ${t.week}: Score ${t.score || '-'}, Strong: ${t.strong || '-'}, Weak: ${t.weak || '-'}, Remarks: ${t.remarks || '-'}</li>`).join("")}
    </ul>
    <h3 style="margin-top:10px;">Mock Interviews</h3>
    <ul>
      ${s.interviews.map((m,i) => `<li>Mock ${i+1}: Date ${m.date || '-'}, Remarks: ${m.remarks || '-'}</li>`).join("")}
    </ul>
    <h3 style="margin-top:10px;">Action Plan</h3>
    <ul>
      ${s.actions.map((a,i) => `<li>Action ${i+1}: Area ${a.area || '-'}, Steps: ${a.steps || '-'}, Target: ${a.target || '-'}</li>`).join("")}
    </ul>
  `;
  document.body.appendChild(pdfContent);

  try {
    const canvas = await html2canvas(pdfContent);
    const imgData = canvas.toDataURL("image/png");
    doc.addImage(imgData, "PNG", 20, 20, 550, 0);
    doc.save(`${s.name}_Report.pdf`);
  } catch (err) {
    console.error("PDF generation error:", err);
    alert("Error generating PDF. See console for details.");
  }

  document.body.removeChild(pdfContent);
}

// ---------- Search ----------
searchInput.addEventListener('input', renderList);

// ---------- Init ----------
renderList();
