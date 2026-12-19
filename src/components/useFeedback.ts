import { App } from 'antd';

/** 在 DiguaProvider 内获取 message、notification 和 modal 的上下文实例。 */
export function useFeedback() {
  return App.useApp();
}
