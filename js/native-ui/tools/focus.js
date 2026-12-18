import { render as list, grid, metric, link, url, t, edit, read, patch } from './focus-common.js';
import { readTasks, saveTask } from './data/task-store.js';
import { readWorkspace } from './data/workspace-store.js';

export function render(ctx) {
  const people = readWorkspace().members.filter(person => person.status === 'active');
  const model = {
    title:'Team capacity', columns:['Name','Open tasks','Capacity','Available'],
    rows() {
      const tasks = readTasks().filter(task => !task.completed);
      const capacity = read('weekly-limits',{});
      return people.map(({id,name}) => {
        const open = tasks.filter(task => task.assigneeId === id);
        const limit = capacity[id] ?? 3;
        return {id,open,limit,cells:[name,open.length,limit,Math.max(0,limit-open.length)]};
      });
    },
    summary(rows) {
      return [grid(metric('Active members',rows.length),metric('Open tasks',rows.reduce((n,r)=>n+r.open.length,0)),
        metric('Over capacity',rows.filter(r=>r.open.length>r.limit).length))];
    },
    controls({id,limit,cells}) {
      return [edit(t('Capacity')+' · '+cells[0],limit,'number',value =>
        model.update(()=>patch('weekly-limits',id,Number(value))),{min:0,max:99,required:true})];
    },
  };
  list(ctx,model);
  const moves = {
    secondary:true, title:'Assign open tasks', columns:['Task','Due date','Assignee'],
    rows:()=>readTasks().filter(task=>!task.completed && task.projectId).map(task=>({
      task,id:task.id,cells:[task.title,task.dueDate,people.find(p=>p.id===task.assigneeId)?.name || '—'],
    })),
    summary:()=>[],
    controls({task}) {
      return [edit(task.title,task.assigneeId,[['','Unassigned'],...people.map(p=>[p.id,p.name])],
        assigneeId=>moves.update(()=>{saveTask(task,{...task,assigneeId});model.update(()=>{});})),
      link('Open task',url('projects',{task:task.id}))];
    },
  };
  list(ctx,moves);
}
