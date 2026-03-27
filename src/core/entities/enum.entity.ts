export enum EUserGender {
  MALE = 'MALE',
  FEMALE = 'FEMALE',
}

export enum EUserRole {
  ADMIN = 'ADMIN',
  CLIENT = 'CLIENT',
}

export enum EReportTarget {
  POST = 'POST',
  USER = 'USER',
  COMMENT = 'COMMENT',
}

export enum EReportStatus {
  PENDING = 'PENDING',
  RESOLVED = 'RESOLVED',
  REJECTED = 'REJECTED',
}

export enum EFriendshipStatus {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
}

export enum EMessageType {
  TEXT = 'TEXT',
  MEDIA = 'MEDIA',
  LOCATION = 'LOCATION',
  SYSTEM = 'SYSTEM',
}

export enum EPostType {
  REGULAR = 'REGULAR',
  SHARED = 'SHARED',
}

export enum EPostVisibility {
  PUBLIC = 'PUBLIC',
  FRIENDS = 'FRIENDS',
  PRIVATE = 'PRIVATE',
}

export enum ENotiType {
  LIKE_POST = 'LIKE_POST',
  COMMENT_POST = 'COMMENT_POST',
  REPLY_COMMENT = 'REPLY_COMMENT',
  FRIEND_REQUEST = 'FRIEND_REQUEST',
  FRIEND_ACCEPT = 'FRIEND_ACCEPT',
  CREATE_POST = 'CREATE_POST', 
}

export enum ENotiSourceType {
  FRIEND_REQUEST = 'FRIEND_REQUEST',
  POST = 'POST',
  COMMENT = 'COMMENT',
  USER = 'USER',
}

export enum EMediaType {
  IMAGE = 'IMAGE',
  VIDEO = 'VIDEO',
  AUDIO = 'AUDIO',
}
