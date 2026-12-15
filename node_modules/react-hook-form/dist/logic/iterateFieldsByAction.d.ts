import type { Field, FieldRefs, InternalFieldName, Ref } from '../types';
declare const iterateFieldsByAction: (fields: FieldRefs, action: (ref: Ref, name: string, _f: Field["_f"]) => 1 | undefined | void, fieldsNames?: Set<InternalFieldName> | InternalFieldName[] | 0) => true | undefined;
export default iterateFieldsByAction;
//# sourceMappingURL=iterateFieldsByAction.d.ts.map