'use client';
import { useId } from 'react';

const Field = ({ label, problem, as: Tag = 'input', children, ...rest }) => {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Tag id={id} aria-invalid={Boolean(problem)} aria-describedby={problem ? `${id}-problem` : undefined} {...rest}>{children}</Tag>
      {problem && <p className="problem" id={`${id}-problem`}>{problem}</p>}
    </div>
  );
};
export default Field;
