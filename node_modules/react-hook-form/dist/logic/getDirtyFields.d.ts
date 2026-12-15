import type { FieldRefs, InternalNameSet } from '../types';
type DirtyFieldsTree = Record<string, unknown>;
export default function getDirtyFields<T>(data: T, formValues: T, dirtyFieldsFromValues?: DirtyFieldsTree, fieldRefs?: FieldRefs, fieldArrayNames?: InternalNameSet): DirtyFieldsTree;
export {};
//# sourceMappingURL=getDirtyFields.d.ts.map