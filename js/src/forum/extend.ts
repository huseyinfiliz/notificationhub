import Extend from 'flarum/common/extenders';
import Forum from 'flarum/common/models/Forum';
import commonExtend from '../common/extend';

declare module 'flarum/common/models/Forum' {
  export default interface Forum {
    huseyinfilizNotificationAll(): boolean;
    huseyinfilizNotificationUser(): boolean;
  }
}

export default [
  ...commonExtend,

  new Extend.Model(Forum).attribute('huseyinfilizNotificationAll').attribute('huseyinfilizNotificationUser'),
];
