import { Draggable, Droppable } from '@hello-pangea/dnd';
import { Plus, GripVertical, Pencil, ArrowLeft, ArrowRight, Trash2, Check } from 'lucide-react';
import Card from './Card';
import { Menu } from './Controls';
import { matches } from '../board';
export default function Column({ list, index, count, disabled, filters, open, move }) {
  const tasks = list.tasks.filter((t) => matches(t, list, filters));
  const create = () => open({ kind: 'task', listId: list.id });
  const color = list.is_done ? 'done' : ['todo', 'doing', 'review', 'extra'][index % 4];
  return (
    <Draggable draggableId={list.id} index={index} isDragDisabled={disabled}>
      {(provided, state) => (
        <section
          ref={provided.innerRef}
          {...provided.draggableProps}
          className={'column ' + color + (state.isDragging ? ' dragging' : '')}
          aria-label={list.title}
        >
          <div className="row column-header">
            <span
              className="grip"
              {...provided.dragHandleProps}
              aria-label={'Drag column ' + list.title}
            >
              <GripVertical />
            </span>
            <span className="dot">{list.is_done && <Check />}</span>
            <h2 className="truncate">{list.title}</h2>
            <span className="count">{tasks.length}</span>
            <button className="icon tiny" aria-label={'Add task to ' + list.title} onClick={create}>
              <Plus />
            </button>
            <Menu name={list.title}>
              <button onClick={() => open({ kind: 'column', item: list })}>
                <Pencil />
                Rename column
              </button>
              <button disabled={!index || disabled} onClick={() => move(index - 1)}>
                <ArrowLeft />
                Move left
              </button>
              <button disabled={index === count - 1 || disabled} onClick={() => move(index + 1)}>
                <ArrowRight />
                Move right
              </button>
              <button className="red" onClick={() => open({ kind: 'deleteList', item: list })}>
                <Trash2 />
                Delete column
              </button>
            </Menu>
          </div>
          <Droppable droppableId={list.id} type="TASK" isDropDisabled={disabled}>
            {(drop, snapshot) => (
              <div
                ref={drop.innerRef}
                {...drop.droppableProps}
                className={'task-stack ' + (snapshot.isDraggingOver ? 'over' : '')}
              >
                {tasks.map((task, i) => (
                  <Card
                    key={task.id}
                    index={i}
                    list={list}
                    task={task}
                    open={open}
                    disabled={disabled}
                  />
                ))}
                {drop.placeholder}
                {!tasks.length && !snapshot.isDraggingOver && (
                  <p className="empty-column">
                    {list.tasks.length ? 'No matches' : 'No tasks yet'}
                  </p>
                )}
              </div>
            )}
          </Droppable>
          <button className="subtle quick" onClick={create}>
            <Plus />
            Add task
          </button>
        </section>
      )}
    </Draggable>
  );
}
