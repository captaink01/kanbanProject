import {
  CalendarDays,
  Check,
  ArrowRightLeft,
  AlignLeft,
  ChevronsUp,
  Equal,
  ChevronDown,
} from 'lucide-react';
import { Draggable } from '@hello-pangea/dnd';
import { localDate } from '../board';

function Cover({ kind }) {
  if (kind === 'palette')
    return (
      <div className="cover palette" aria-hidden="true">
        {['#26214e', '#6454df', '#a195f8', '#f4b3db', '#ffd888'].map((color) => (
          <i key={color} style={{ background: color }} />
        ))}
      </div>
    );
  return (
    <svg
      viewBox="0 0 260 108"
      className="cover"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      {kind === 'hills' ? (
        <>
          <rect width="260" height="108" fill="#ffdbb1" />
          <circle cx="174" cy="51" r="31" fill="#fff3ce" />
          <path fill="#fd9b77" d="M0 54Q60 22 115 60Q151 91 201 44Q230 15 260 22V108H0Z" />
          <path fill="#e1655d" d="M0 50Q44 32 101 71T195 74T260 46V108H0Z" />
          <path fill="#713c69" d="M0 70Q81 47 149 98Q182 109 224 81L260 62V108H0Z" />
          <path fill="#382e5a" d="M0 76Q55 116 149 101T260 85V108H0Z" />
          <g fill="none" stroke="#78383b" strokeWidth="1.4">
            <path d="M59 25q6-3 9 2q1-6 8-6M82 36q4-3 7 0q1-4 6-4" />
          </g>
        </>
      ) : (
        <>
          <rect width="260" height="108" fill="#c9c2ff" />
          <circle cx="180" cy="96" r="86" fill="#7561ea" />
          <circle cx="75" cy="14" r="57" fill="#ae9df9" />
          <g transform="translate(128,53) rotate(-22)">
            {Array.from({ length: 19 }, (_, i) => (
              <ellipse
                key={i}
                cx={i * 4 - 36}
                cy="0"
                rx="35"
                ry="42"
                fill="none"
                stroke={i < 8 ? '#493bb3' : '#fff'}
                strokeWidth="1.6"
                transform={'rotate(' + i * 3 + ')'}
              />
            ))}
          </g>
          <path fill="#ffefa2" d="M211 11l4 12 12 4-12 4-4 12-4-12-12-4 12-4z" />
          <circle cx="40" cy="77" r="6" fill="#fefbde" />
        </>
      )}
    </svg>
  );
}
export default function Card({ task, list, index, disabled, open }) {
  const edit = { task, listId: list.id, kind: 'task' };
  const DueIcon = list.is_done ? Check : CalendarDays;
  const Priority = { high: ChevronsUp, medium: Equal, low: ChevronDown }[task.priority];
  return (
    <Draggable draggableId={task.id} index={index} isDragDisabled={disabled}>
      {(provided, state) => (
        <article
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          className={'task ' + (state.isDragging ? 'dragging' : '')}
          aria-label={'Drag ' + task.content}
          data-testid="task"
        >
          {task.cover && <Cover kind={task.cover} />}
          <div className="row spread">
            <span className={'chip ' + task.priority}>
              <Priority />
              {task.priority}
            </span>
            <button
              className="icon tiny"
              aria-label={'Move ' + task.content}
              title="Move task"
              onClick={() => open({ ...edit, kind: 'move' })}
            >
              <ArrowRightLeft />
            </button>
          </div>
          <button
            className={'task-name ' + (list.is_done ? 'finished' : '')}
            onClick={() => open(edit)}
          >
            {task.content}
          </button>
          <div className="row spread foot">
            {task.due_date ? (
              <span
                className={list.is_done ? 'complete' : task.due_date < localDate() ? 'red' : ''}
              >
                <DueIcon />
                {task.due_date === localDate()
                  ? 'Today'
                  : new Date(task.due_date + 'T12:00:00').toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                    })}
              </span>
            ) : (
              <span>No due date</span>
            )}
            {task.description && <AlignLeft aria-label="Has description" />}
          </div>
        </article>
      )}
    </Draggable>
  );
}
