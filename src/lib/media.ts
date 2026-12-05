import * as DocumentPicker from 'expo-document-picker';
import { Platform } from 'react-native';
import { supabase } from './supabase';

export type Picked = DocumentPicker.DocumentPickerAsset;

export async function pickFile(type: string | string[]): Promise<Picked | null> {
  const res = await DocumentPicker.getDocumentAsync({ type, copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets?.length) return null;
  return res.assets[0];
}

function extOf(name: string) {
  const i = name.lastIndexOf('.');
  return i >= 0 ? name.slice(i + 1).toLowerCase() : 'bin';
}

async function body(asset: Picked): Promise<Blob | ArrayBuffer> {
  if (Platform.OS === 'web' && asset.file) return asset.file;
  const res = await fetch(asset.uri);
  return await res.arrayBuffer();
}

/** Upload a lesson file to the private bucket under <courseId>/. Returns the object path. */
export async function uploadCourseMedia(courseId: string, lessonId: string, asset: Picked) {
  const path = `${courseId}/${lessonId}-${Date.now()}.${extOf(asset.name)}`;
  const { error } = await supabase.storage
    .from('course-media')
    .upload(path, await body(asset), { contentType: asset.mimeType ?? undefined, upsert: true });
  if (error) throw new Error(error.message);
  return path;
}

/** Upload an image to the public bucket under <userId>/. Returns its public URL. */
export async function uploadPublicImage(userId: string, folder: string, asset: Picked) {
  const path = `${userId}/${folder}-${Date.now()}.${extOf(asset.name)}`;
  const { error } = await supabase.storage
    .from('public-assets')
    .upload(path, await body(asset), { contentType: asset.mimeType ?? 'image/jpeg', upsert: true });
  if (error) throw new Error(error.message);
  return supabase.storage.from('public-assets').getPublicUrl(path).data.publicUrl;
}

export async function signedMediaUrl(path: string, seconds = 60 * 60) {
  const { data, error } = await supabase.storage.from('course-media').createSignedUrl(path, seconds);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}
