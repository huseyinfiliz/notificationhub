import Extend from 'flarum/common/extenders';
import Forum from 'flarum/common/models/Forum';
import commonExtend from '../common/extend';

export default [
  ...commonExtend,

  new Extend.Model(Forum).attribute('huseyinfilizNotificationAll').attribute('huseyinfilizNotificationUser'),
];
