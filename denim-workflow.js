// 실습 전용: 역할은 인증이 아니며 같은 출처·브라우저의 저장소만 공유한다.
(() => {
  const KEY = 'dailyfit.denim-size-workflow.v1';
  const sizes = ['S', 'M', 'L'];
  const columns = ['허리', '밑위', '허벅지', '총장'];
  const initial = { S: [72, 28, 31, 100], M: [76, 29, 32.5, 101], L: [80, 30, 34, 102] };
  const copy = value => JSON.parse(JSON.stringify(value));
  const fresh = () => ({ version: 1, revision: "initial", productId: 'denim', approved: copy(initial), draft: null, request: null, status: 'idle', rejectionReason: '' });
  function read() {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return fresh();
    const data = JSON.parse(raw);
    if (data?.version !== 1 || data.productId !== 'denim' || typeof data.revision !== "string") throw new Error('저장 데이터를 읽을 수 없습니다. 실습 데이터 초기화로 복원해 주세요.');
    return data;
  }
  function validate(values, numericOnly = false) {
    const errors = {};
    sizes.forEach(size => columns.forEach((column, index) => {
      const raw = values?.[size]?.[index];
      const allowed = typeof raw === 'number' || (!numericOnly && typeof raw === 'string' && raw.trim() !== '');
      if (!allowed || !Number.isFinite(Number(raw)) || Number(raw) <= 0) errors[`${size}-${index}`] = `${size} ${column}: 0보다 큰 숫자를 입력해 주세요.`;
    }));
    return errors;
  }
  const normalized = values => Object.fromEntries(sizes.map(size => [size, values[size].map(Number)]));
  function change(role, action, revision, values, reason) {
    const data = read();
    if (data.revision !== revision) throw new Error('다른 탭에서 변경되었습니다. 새로고침 후 최신 내용을 확인해 주세요.');
    const pending = data.status === 'pending' && data.request;
    if (['save', 'submit', 'cancel'].includes(action) && role !== 'md') throw new Error('MD 역할에서 실행해 주세요.');
    if (['approve', 'reject'].includes(action) && role !== 'reviewer') throw new Error('검수자 역할에서 실행해 주세요.');
    if (action === 'save' || action === 'submit') {
      if (pending) throw new Error('검수 대기 중에는 수정할 수 없습니다. 먼저 요청을 취소해 주세요.');
      if (action === 'submit' && Object.keys(validate(values)).length) throw new Error('모든 실측값을 올바르게 입력해 주세요.');
      data.draft = copy(values);
      if (action === 'submit') {
        data.request = { values: normalized(values), id: crypto.randomUUID() };
        data.status = 'pending'; data.rejectionReason = '';
      } else if (data.status !== 'rejected') data.status = 'draft';
    } else if (action === 'cancel') {
      if (!pending) throw new Error('대기 중인 요청이 없습니다.');
      data.request = null; data.status = 'cancelled';
    } else if (action === 'approve' || action === 'reject') {
      if (!pending) throw new Error('대기 중인 요청이 없습니다.');
      if (action === 'approve') {
        if (Object.keys(validate(data.request.values, true)).length) throw new Error('요청 실측값이 올바르지 않습니다.');
        data.approved = copy(data.request.values); data.draft = null;
        data.rejectionReason = ''; data.status = 'idle';
      } else {
        if (typeof reason !== 'string' || !reason.trim()) throw new Error('반려 사유를 입력해 주세요.');
        data.rejectionReason = reason.trim(); data.status = 'rejected';
      }
      data.request = null;
    } else throw new Error('지원하지 않는 작업입니다.');
    data.revision = crypto.randomUUID();
    localStorage.setItem(KEY, JSON.stringify(data));
    return data;
  }
  function reset() {
    // 이 기능의 키만 제거한다. 고객 화면의 메모리 상태와 다른 키는 건드리지 않는다.
    localStorage.removeItem(KEY);
    return fresh();
  }
  window.DenimWorkflow = { KEY, sizes, columns, read, validate, change, reset };
})();
