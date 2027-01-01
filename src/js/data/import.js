import { recapError } from "./fields.js";
import { catalog, MiB, unpack, ZipError } from "./zip.js";
import { addPreviews } from "./previews.js";

const jsonLimit = 64 * MiB;
const messages = {
  tooLarge: [
    "Файл JSON больше 64 МБ. Экспортируйте один чат за меньший период.",
    "The JSON file is larger than 64 MiB. Export one chat for a shorter period.",
  ],
  damaged: [
    "Не удалось прочитать ZIP. Распакуйте архив и выберите result.json.",
    "Couldn’t read this ZIP. Unzip it and choose result.json.",
  ],
  unsupported: [
    "Распакуйте архив и выберите result.json. Это сжатие ZIP не поддерживается браузером.",
    "Your browser doesn’t support this ZIP compression method. Unzip the file and choose result.json.",
  ],
  split: [
    "Выберите цельный ZIP или распакуйте архив и откройте result.json.",
    "Choose a single ZIP file or unzip the archive and open result.json.",
  ],
  tooMany: [
    "В ZIP слишком много файлов. Распакуйте его и выберите result.json.",
    "There are too many files in this ZIP. Unzip it and choose result.json.",
  ],
  missing: [
    "В ZIP нет result.json. Выберите экспорт чата Telegram в формате JSON.",
    "This ZIP doesn’t contain result.json. Choose a Telegram chat exported in JSON format.",
  ],
  multiple: [
    "В ZIP несколько файлов result.json. Выберите экспорт одного чата.",
    "This ZIP contains multiple result.json files. Choose an export of just one chat.",
  ],
  password: [
    "ZIP защищён паролем. Распакуйте его и выберите result.json.",
    "This ZIP is password protected. Unzip it and choose result.json.",
  ],
  empty: [
    "Файл пуст. Выберите result.json или ZIP с экспортом чата.",
    "The file is empty. Choose result.json or a ZIP containing your chat export.",
  ],
  wrongType: [
    "Выберите result.json или ZIP с экспортом чата Telegram в формате JSON.",
    "Choose result.json or a ZIP containing a Telegram chat exported in JSON format.",
  ],
  invalid: [
    "Не удалось прочитать JSON. Выберите исходный result.json из Telegram Desktop.",
    "Couldn’t read the JSON. Choose the original result.json from Telegram Desktop.",
  ],
};

export async function readRecapExport(file, lang = "ru") {
  const issue = (code) => recapError(lang, ...messages[code]);
  if (!file?.size) throw issue("empty");
  let text;
  let zip;
  if (/\.zip$/i.test(file.name)) {
    try {
      zip = await catalog(file);
      text = new TextDecoder().decode(await unpack(zip, zip.json, jsonLimit));
    } catch (error) {
      if (error instanceof ZipError) throw issue(error.message);
      throw error;
    }
  } else {
    if (!/\.json$/i.test(file.name)) throw issue("wrongType");
    if (file.size > jsonLimit) throw issue("tooLarge");
    text = await file.text();
  }
  let source;
  try {
    source = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw issue("invalid");
  }
  await addPreviews(source, zip);
  return source;
}
