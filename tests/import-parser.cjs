const test=require('node:test');
const assert=require('node:assert/strict');
const {parse,restSeconds}=require('../public/my-workout/import-parser.js');
const {toImportText}=require('../public/my-workout/share-format.js');
const one=(line,day='## Segunda')=>parse(`${day}\n${line}`).plan[1]?.items[0];

test('lê de volta, sem perdas, a ficha gerada pelo compartilhamento',()=>{
  const plan={
    1:{title:'Full Body A',items:[{name:'Agachamento livre',sets:'3',reps:'6–8',restSeconds:90,machine:'04',cycle:'A',image:'https://example.com/s.jpg'},{name:'Prancha',sets:'3',reps:'30–45 s'}]},
    3:{title:'Quarta de pernas',items:[{name:'Abdômen',sets:'—',reps:'Conforme seu plano',cycle:'B'},{name:'Esteira',sets:'1',reps:'20–30 min',restSeconds:0}]}
  };
  const result=parse(toImportText(plan));
  assert.deepEqual(result.plan,plan);
  assert.deepEqual(result.ignored,[]);
  assert.deepEqual(result.notes,[]);
});

test('aceita variações do título do dia',()=>{
  for(const [heading,day,title] of [['## Terca — A',2,'A'],['**Terça-feira: A**',2,'A'],['TERÇA - A',2,'A'],['Sábado',6,'Sábado'],['## Treino A - Sexta',5,'Treino A'],['Treino B (Quinta-feira)',4,'Treino B'],['Seg: A',1,'A'],['### Quarta Pernas',3,'Pernas'],['Domingo (leve)',0,'leve']]){
    const {plan}=parse(`${heading}\n| Supino | 3 | 8 |`);
    assert.deepEqual(Object.keys(plan),[String(day)],heading);
    assert.equal(plan[day].title,title,heading);
  }
});

test('aceita variações do exercício',()=>{
  const bench={name:'Supino reto',sets:'3',reps:'10'};
  for(const line of ['Supino reto 3x10','- Supino reto 3 x 10','1. Supino reto: 3×10','1 - Supino reto - 3x10 reps','Supino reto | 3x10','| Supino reto | 3 séries | 10 reps |','Supino reto\t3\t10','3x10 Supino reto','Supino reto 3 séries de 10 repetições','**Supino reto** 3x10'])assert.deepEqual(one(line),bench,line);
  assert.equal(one('Supino 3x8-12').reps,'8-12');
  assert.equal(one('Supino 4x12/10/8/6').reps,'12/10/8/6');
  assert.equal(one('Prancha 3x30s').reps,'30s');
  assert.equal(one('Barra 3x até a falha').reps,'até a falha');
  assert.deepEqual(one('Esteira 20 min'),{name:'Esteira',sets:'1',reps:'20 min'});
  assert.equal(one('Leg press 45 4x12').name,'Leg press 45');
  assert.equal(one('Supino 3x10 descanso 90s').restSeconds,90);
  assert.equal(one('Supino 3x10 (1:30)').restSeconds,90);
});

test('entende os formatos comuns de descanso',()=>{
  for(const [text,seconds] of [['90',90],['90s',90],['90 seg',90],['1:30',90],['1min30',90],['1 min',60],["2'",120],['descanso: 45',45],['0',0]])assert.equal(restSeconds(text),seconds,text);
  for(const text of ['até recuperar','1801','60-90',''])assert.equal(restSeconds(text),null,text);
});

test('informa o que não entendeu em vez de descartar em silêncio',()=>{
  const result=parse('## Segunda\nSupino 3x10\nRosca do jeito de sempre\nRemada | 3 | 10 | até recuperar\nAgachamento 3x10 40kg');
  assert.deepEqual(result.ignored,[{line:3,text:'Rosca do jeito de sempre'}]);
  assert.deepEqual(result.notes.map(({line})=>line),[4,5]);
  assert.equal(result.exercises,3);
  assert.deepEqual(parse('Supino 3x10').ignored,[{line:1,text:'Supino 3x10'}]);
  assert.equal(parse('## Segunda\nSupino 3x10 - 60s').ignored.length,1);
});

test('nunca coloca exercícios de outro treino no dia anterior',()=>{
  assert.deepEqual(parse('## Segunda\nSupino 3x10\n## Terca\nLeg press 4x10').plan[1].items.length,1);
  const unknown=parse('## Segunda\nSupino 3x10\n## Treino B\nLeg press 4x10');
  assert.equal(unknown.plan[1].items.length,1);
  assert.equal(unknown.ignored.length,2);
  assert.equal(parse('## Segunda\n### Peito\nSupino 3x10').plan[1].items.length,1);
  assert.equal(parse('## Segunda a sexta\nSupino 3x10').exercises,0);
});

test('preenche dois dias e junta títulos repetidos do mesmo dia',()=>{
  const both=parse('## Segunda e Quinta — A\nSupino 3x10').plan;
  assert.deepEqual(Object.keys(both),['1','4']);
  assert.equal(both[4].title,'A');
  assert.notEqual(both[1].items[0],both[4].items[0]);
  assert.equal(parse('## Segunda\nSupino 3x10\n## Segunda\nRemada 3x10').plan[1].items.length,2);
});

test('ignora cabeçalho e separadores de tabela',()=>{
  const result=parse('Segue meu treino:\n\n## Segunda\n| Exercício | Séries | Reps |\n|---|---|---|\n| Supino | 3 | 10 |\n---');
  assert.equal(result.exercises,1);
  assert.deepEqual(result.ignored,[]);
});
