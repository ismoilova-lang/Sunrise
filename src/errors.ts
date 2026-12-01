export type NoticeKind = 'server' | 'offline';

export class RequestNotice extends Error {
  readonly kind: NoticeKind;

  constructor(kind: NoticeKind) {
    super(kind);
    this.name = 'RequestNotice';
    this.kind = kind;
  }
}

export function noticeCopy(kind: NoticeKind): {title: string; body: string} {
  if (kind === 'server') {
    return {
      title: 'Ошибка 503',
      body: 'Сервер временно недоступен и не смог ответить на запрос. Подождите и обновите страницу: иногда такая ошибка исчезает сама через несколько минут.',
    };
  }

  return {
    title: 'Нет соединения',
    body: 'Соединение с интернетом отключено, поэтому запрос не выполнился. Включите сеть и повторите попытку.',
  };
}

export function asOffline(error: unknown): RequestNotice {
  const message = error instanceof Error ? error.message : String(error);
  if (/network request failed|failed to fetch|network error|offline|internet/i.test(message)) {
    return new RequestNotice('offline');
  }
  if (error instanceof Error) {
    throw error;
  }
  throw new Error(message);
}
