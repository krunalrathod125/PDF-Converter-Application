import React from 'react';
import FileCard from './FileCard';

export default function FileList({
  files = [],
  reorderable = false,
  onReorder,
  onRemove,
  thumbnails = {},
}) {
  if (!files.length) return null;

  const moveItem = (from, to) => {
    if (!onReorder || to < 0 || to >= files.length) return;
    const next = [...files];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onReorder(next);
  };

  return (
    <div className="space-y-2.5">
      {files.map((file, idx) => (
        <FileCard
          key={file.fileId}
          file={file}
          index={idx}
          total={files.length}
          reorderable={reorderable}
          onMoveUp={(i) => moveItem(i, i - 1)}
          onMoveDown={(i) => moveItem(i, i + 1)}
          onRemove={onRemove}
          thumbnail={thumbnails[file.fileId] || null}
        />
      ))}
    </div>
  );
}
