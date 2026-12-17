'use strict';
// NBC News survey #260605. Q5, Q8 and Q15–Q17. Registered voters.
// Comparisons use the trends printed with each question, except Congress
// in November 2018, which uses the final NBC News / WSJ reading.
// “Now” is the fixed Oct 28–30 reading in this Nov 2026 exhibit.
const boards=[
 {key:'control',tab:'Congress',title:'Which party should control Congress?',colors:'DR',
  headers:['Now','Nov 2022','Nov 2018'],n:1000,question:8,
  labels:['Democrat','Republican'],data:[[52,47,49],[45,47,43]],
  series:{headers:['Oct 2026','Sep 2026','Jun 2026','Mar 2026'],data:[[52,50,49,50],[45,45,44,44]]}},
 {key:'job',tab:'Job rating',title:'Trump job performance',colors:'UU',
  headers:['Now'],n:1000,question:5,
  labels:['Approve','Disapprove'],data:[[40],[60]],
  series:{headers:['Oct 2026','Sep 2026','Jun 2026','Mar 2026'],data:[[40,41,42,44],[60,56,57,54]]}},
 {key:'economy',tab:'Economy',title:'How do you feel about the current state of the economy?',colors:'UU',
  headers:['Now','Nov 2018'],n:500,question:15,
  labels:['Satisfied','Dissatisfied'],data:[[26,68],[73,29]],
  series:{headers:['Oct 2026','Nov 2022','Nov 2018'],data:[[26,19,68],[73,81,29]]}},
 {key:'finances',tab:'Finances',title:'How do you feel about your own finances?',colors:'UU',
  headers:['Now','Sep 2023','Nov 2018'],n:500,question:16,
  labels:['Satisfied','Dissatisfied'],data:[[49,55,74],[51,44,24]]}
];
const issues=[
 ['Immigration',34,45,8,13,0,500],['Government corruption',29,34,8,28,1,500],
 ['The economy',37,39,9,14,1,500],['Protecting democracy',39,39,10,12,0,500],
 ['Inflation',34,33,11,21,1,500],['The war in Iran',40,35,8,17,0,500],
 ['Transgender issues',40,35,7,16,2,1000]
];
for(const [i,[label,d,r,both,neither,unknown,n]] of issues.entries()){
 boards.push({key:'issue'+i,tab:label,title:'Which party would do better on '+label.toLowerCase()+'?',n,question:17,issue:true,
  headers:['Oct 2026'],colors:'DRUUU',labels:['Democrat','Republican','About the same','Neither','Not sure'],data:[[d],[r],[both],[neither],[unknown]]});
}
module.exports={boards,issues};
