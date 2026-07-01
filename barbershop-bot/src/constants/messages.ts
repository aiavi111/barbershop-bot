import { formatPrice } from '../utils/format';
import { escapeHtml } from '../utils/format';

export interface BookingSummaryView {
  serviceName: string;
  barberName: string;
  dateLabel: string;
  timeLabel: string;
  price: number;
}

export interface GroupNotifyView {
  clientName: string;
  barberName: string;
  serviceName: string;
  dateLabel: string;
  timeLabel: string;
}

/** All user-facing Russian copy lives here — one place to review/tweak the bot's voice. */
export const msg = {
  common: {
    error: 'Что-то пошло не так. Попробуйте ещё раз или начните заново командой /start.',
    unknownCommand: 'Не понимаю эту команду. Воспользуйтесь кнопками меню 👇',
    cancelled: 'Действие отменено.',
    notRegistered: 'Сначала нужно зарегистрироваться — нажмите /start.',
    pickFromButtons: 'Пожалуйста, воспользуйтесь кнопками ниже 👇',
    slotTaken: 'К сожалению, это время только что занял другой клиент.',
    mainMenuPrompt: 'Выберите действие в меню:',
    back: '◀️ Назад',
    invalidDate: 'Не получилось распознать дату. Попробуйте ещё раз.',
    dateInPast: 'Эта дата уже прошла. Выберите другую.',
    tooFarAhead: 'Так далеко вперёд записи ещё не открыты.',
  },

  client: {
    welcome: (shopName: string) =>
      `👋 Добро пожаловать в <b>${escapeHtml(shopName)}</b>!\n\nЗдесь можно записаться на стрижку, посмотреть свободное время барберов и управлять своими записями — всё прямо в Telegram.`,
    askContact: 'Для записи поделитесь номером телефона — нажмите кнопку ниже 👇',
    contactRequired: 'Пожалуйста, воспользуйтесь кнопкой «📱 Отправить номер телефона».',
    askName: 'Как вас зовут? Напишите, пожалуйста, имя.',
    registrationDone: (firstName: string) => `Готово, ${escapeHtml(firstName)}! Вы зарегистрированы 🎉`,
    alreadyRegistered: 'Вы уже зарегистрированы 🙂',

    chooseService: '💈 Выберите услугу:',
    noServices: 'Пока нет доступных услуг. Загляните позже.',
    chooseBarber: '👨‍🔧 Выберите барбера:',
    noBarbers: 'Пока нет барберов, оказывающих эту услугу.',
    chooseDate: '📅 Выберите дату:',
    chooseTime: (dateLabel: string) => `🕒 Свободное время на ${dateLabel}:`,
    noSlots: 'На эту дату свободного времени нет. Выберите другую дату.',
    confirmBooking: (v: BookingSummaryView) =>
      `Проверьте запись:\n\n💈 Услуга: ${escapeHtml(v.serviceName)}\n👨‍🔧 Барбер: ${escapeHtml(v.barberName)}\n📅 Дата: ${v.dateLabel}\n🕒 Время: ${v.timeLabel}\n💰 Стоимость: ${formatPrice(v.price)}\n\nВсё верно?`,
    bookingSuccess: (v: BookingSummaryView) =>
      `✅ Вы успешно записаны!\n\n📅 Дата: ${v.dateLabel}\n🕒 Время: ${v.timeLabel}\n👨‍🔧 Барбер: ${escapeHtml(v.barberName)}\n💈 Услуга: ${escapeHtml(v.serviceName)}\n💰 Стоимость: ${formatPrice(v.price)}`,

    myBookingsHeader: '📅 Ваши предстоящие записи:',
    myBookingsEmpty: 'У вас пока нет предстоящих записей. Нажмите «✂️ Записаться», чтобы выбрать время.',
    bookingCard: (v: BookingSummaryView & { dateWithWeekday: string }) =>
      `📅 ${v.dateWithWeekday}\n🕒 ${v.timeLabel}\n👨‍🔧 ${escapeHtml(v.barberName)}\n💈 ${escapeHtml(v.serviceName)}\n💰 ${formatPrice(v.price)}`,
    cancelConfirm: 'Отменить эту запись?',
    cancelDone: 'Запись отменена.',
    notifyCancelledByShop: (v: BookingSummaryView) =>
      `К сожалению, ваша запись отменена.\n\n📅 ${v.dateLabel}\n🕒 ${v.timeLabel}\n👨\u200d🔧 ${escapeHtml(v.barberName)}\n💈 ${escapeHtml(v.serviceName)}\n\nЕсли остались вопросы — загляните в «📞 Контакты».`,
    rescheduleChooseDate: '📅 Выберите новую дату:',
    rescheduleChooseTime: (dateLabel: string) => `🕒 Свободное время на ${dateLabel}:`,
    rescheduleDone: (v: BookingSummaryView) =>
      `✅ Запись перенесена!\n\n📅 Новая дата: ${v.dateLabel}\n🕒 Новое время: ${v.timeLabel}\n👨‍🔧 Барбер: ${escapeHtml(v.barberName)}\n💈 Услуга: ${escapeHtml(v.serviceName)}`,

    barbersHeader: '👨‍🔧 Наши барберы:',
    barbersEmpty: 'Пока нет добавленных барберов.',
    servicesHeader: '💈 Наши услуги:',
    servicesEmpty: 'Пока нет доступных услуг.',
    serviceCard: (name: string, price: number, durationLabel: string) =>
      `💈 <b>${escapeHtml(name)}</b>\n💰 ${formatPrice(price)} · ⏱ ${durationLabel}`,

    contactsFallback: 'Контакты скоро появятся. Обратитесь к администратору.',

    reminder24h: (v: BookingSummaryView) =>
      `⏰ Напоминаем: ${v.dateLabel} в ${v.timeLabel} у вас запись к ${escapeHtml(v.barberName)} (${escapeHtml(v.serviceName)}).`,
    reminder2h: (v: BookingSummaryView) =>
      `⏰ Через 2 часа, в ${v.timeLabel}, у вас запись к ${escapeHtml(v.barberName)} (${escapeHtml(v.serviceName)}).`,
    reminder30m: (v: BookingSummaryView) =>
      `⏰ Через 30 минут, в ${v.timeLabel}, у вас запись к ${escapeHtml(v.barberName)}. Ждём вас!`,
    reviewRequest: 'Спасибо, что заглянули к нам! Оцените, пожалуйста, качество услуги:',
    reviewAskComment: 'Спасибо! Хотите добавить комментарий? Напишите его или нажмите «Пропустить».',
    reviewThanks: 'Спасибо за отзыв! 🙏',
  },

  barber: {
    notBarber: 'Этот раздел доступен только барберам.',
    todayHeader: '📅 Ваши записи на сегодня:',
    todayEmpty: 'На сегодня записей нет.',
    scheduleHeader: '📆 Ваше расписание:',
    scheduleEmpty: 'Записей не найдено.',
    scheduleDayLine: (dateLabel: string) => `\n\n<b>${dateLabel}</b>`,
    bookingLine: (timeLabel: string, clientName: string, serviceName: string) =>
      `🕒 ${timeLabel} — ${escapeHtml(clientName)} (${escapeHtml(serviceName)})`,

    closeTimeAskDate: '🚫 Выберите дату, которую хотите закрыть:',
    closeTimeAskStart: 'Во сколько начинается закрытый период? Например: 14:00',
    closeTimeAskEnd: 'Во сколько заканчивается? Например: 17:00',
    closeTimeConfirm: (dateLabel: string, start: string, end: string) => `Закрыть ${dateLabel} с ${start} до ${end}?`,
    closeTimeDone: (dateLabel: string, start: string, end: string) => `🚫 Закрыто: ${dateLabel} с ${start} до ${end}.`,
    invalidTime: 'Не получилось распознать время. Введите время в формате ЧЧ:ММ, например 14:30.',
    endBeforeStart: 'Время окончания должно быть позже времени начала.',

    nluHint:
      'Можно закрывать время обычным текстом, например:\n' +
      '«Сегодня занят с 14 до 17»\n«Завтра с 10 до 12»\n«15 июля с 15:00 до 18:00»\n«Не работаю сегодня»\n«Отпуск с 10 по 20 августа»\n\n' +
      'Либо воспользуйтесь кнопками ниже.',
    nluNotRecognized:
      'Не удалось распознать период из текста. Попробуйте, например «Сегодня занят с 14 до 17», либо воспользуйтесь кнопкой «🚫 Закрыть время».',
    nluConfirm: (label: string) => `Правильно понял: ${label}? Это время будет закрыто для записи.`,

    freeTimeHeader: '✅ Выберите закрытый период, который нужно освободить:',
    freeTimeEmpty: 'Нет закрытых периодов.',
    freeTimeDone: 'Время снова доступно для записи ✅',

    vacationAskStart: '🌴 Укажите дату начала отпуска:',
    vacationAskEnd: '🌴 Укажите дату окончания отпуска:',
    vacationConfirm: (from: string, to: string) =>
      `Оформить отпуск с ${from} по ${to}? Все эти дни будут закрыты для записи.`,
    vacationDone: (from: string, to: string) => `🌴 Отпуск оформлен: с ${from} по ${to}.`,
    vacationEndBeforeStart: 'Дата окончания должна быть не раньше даты начала.',

    notifyNewBooking: (v: BookingSummaryView & { clientName: string }) =>
      `🟢 Новая запись!\n\n👤 ${escapeHtml(v.clientName)}\n💈 ${escapeHtml(v.serviceName)}\n📅 ${v.dateLabel}\n🕒 ${v.timeLabel}`,
    notifyCancelled: (v: BookingSummaryView & { clientName: string }) =>
      `🔴 Запись отменена.\n\n👤 ${escapeHtml(v.clientName)}\n💈 ${escapeHtml(v.serviceName)}\n📅 ${v.dateLabel}\n🕒 ${v.timeLabel}`,
    notifyRescheduled: (v: BookingSummaryView & { clientName: string }, oldLabel: string) =>
      `🟡 Запись перенесена.\n\n👤 ${escapeHtml(v.clientName)}\n💈 ${escapeHtml(v.serviceName)}\nБыло: ${oldLabel}\nСтало: 📅 ${v.dateLabel} 🕒 ${v.timeLabel}`,
    reminder24h: (v: BookingSummaryView & { clientName: string }) =>
      `⏰ Завтра в ${v.timeLabel}: ${escapeHtml(v.clientName)} (${escapeHtml(v.serviceName)}).`,
    reminder1h: (v: BookingSummaryView & { clientName: string }) =>
      `⏰ Через час в ${v.timeLabel}: ${escapeHtml(v.clientName)} (${escapeHtml(v.serviceName)}).`,
  },

  admin: {
    notAdmin: 'Этот раздел доступен только администраторам.',

    addBookingChooseBarber: '➕ Новая запись. Выберите барбера:',
    addBookingChooseService: 'Выберите услугу:',
    addBookingAskName: 'Введите имя клиента:',
    addBookingAskPhone: 'Введите телефон клиента (или нажмите «Пропустить»):',
    addBookingChooseDate: '📅 Выберите дату:',
    addBookingChooseTime: (dateLabel: string) => `🕒 Свободное время на ${dateLabel}:`,
    addBookingConfirm: (v: BookingSummaryView & { clientName: string }) =>
      `Подтвердите запись:\n\n👤 ${escapeHtml(v.clientName)}\n👨‍🔧 ${escapeHtml(v.barberName)}\n💈 ${escapeHtml(v.serviceName)}\n📅 ${v.dateLabel}\n🕒 ${v.timeLabel}\n💰 ${formatPrice(v.price)}`,
    addBookingDone: 'Запись успешно создана ✅',

    deleteBookingHeader: '❌ Выберите запись для удаления:',
    deleteBookingEmpty: 'Будущих записей нет.',
    deleteBookingConfirm: 'Удалить эту запись?',
    deleteBookingDone: 'Запись удалена.',

    barbersHeader: '👥 Барберы:',
    barbersEmpty: 'Барберов пока нет. Нажмите «➕ Добавить барбера».',
    barberAddAskUsername:
      'Введите @username барбера в Telegram.\n\nВажно: барбер должен хотя бы раз отправить боту команду /start, иначе бот не сможет его найти.',
    barberNotFoundByUsername:
      'Пользователь с таким username не найден среди тех, кто писал боту. Попросите барбера сначала отправить /start, затем повторите попытку.',
    barberAlreadyExists: 'Этот пользователь уже является барбером или администратором.',
    barberAddAskDisplayName: 'Введите отображаемое имя барбера (его увидят клиенты):',
    barberAddChooseServices: 'Отметьте услуги, которые выполняет барбер, затем нажмите «✅ Готово»:',
    barberAddDone: (name: string) => `Барбер «${escapeHtml(name)}» добавлен ✅ Теперь настройте его график в разделе «👥 Барберы».`,
    barberEditAskName: 'Введите новое имя барбера:',
    barberEditNameDone: 'Имя обновлено ✅',
    barberDeactivateConfirm: 'Скрыть этого барбера из записи? Существующие записи сохранятся, историю можно будет посмотреть позже.',
    barberDeactivateDone: 'Барбер скрыт из списка для записи.',
    barberReactivateDone: 'Барбер снова активен.',
    barberScheduleHeader: (name: string) => `📆 График барбера ${escapeHtml(name)}. Выберите день недели:`,
    barberScheduleAskShift: (day: string) =>
      `Смена(ы) для «${day}» в формате ЧЧ:ММ-ЧЧ:ММ.\nЕсли смен несколько (с перерывом) — через запятую: 09:00-13:00, 14:00-21:00.\nЕсли выходной — отправьте «-».`,
    barberScheduleInvalid: 'Не получилось распознать график. Пример: 09:00-21:00 или 09:00-13:00, 14:00-21:00',
    barberScheduleSaved: 'График обновлён ✅',
    barberApplyToAllDays: '📋 Применить этот график ко всем дням недели',

    servicesHeader: '💈 Услуги:',
    servicesEmpty: 'Услуг пока нет. Нажмите «➕ Добавить услугу».',
    serviceAddAskName: 'Введите название услуги:',
    serviceAddAskPrice: 'Введите стоимость в рублях (только число):',
    serviceAddAskDuration: 'Введите длительность в минутах (только число):',
    serviceInvalidNumber: 'Введите положительное число.',
    serviceAddDone: (name: string) => `Услуга «${escapeHtml(name)}» добавлена ✅`,
    serviceEditAskName: 'Введите новое название услуги (или «-», чтобы оставить прежним):',
    serviceEditAskPrice: 'Введите новую стоимость в рублях (или «-», чтобы оставить прежней):',
    serviceEditAskDuration: 'Введите новую длительность в минутах (или «-», чтобы оставить прежней):',
    serviceEditDone: 'Услуга обновлена ✅',
    serviceDeactivateConfirm: 'Скрыть эту услугу из записи?',
    serviceDeactivateDone: 'Услуга скрыта.',
    serviceReactivateDone: 'Услуга снова активна.',

    settingsHeader: '⚙️ Настройки:',
    settingsEditContacts: '✏️ Изменить контакты',
    settingsBindGroupInfo: '👥 Подключить группу уведомлений',
    settingsAskContacts: 'Отправьте новый текст для раздела «📞 Контакты» (адрес, телефон, режим работы):',
    settingsContactsSaved: 'Контакты обновлены ✅',
    settingsGroupBindHint:
      'Чтобы бот отправлял уведомления в общую группу сотрудников:\n1. Добавьте бота в группу.\n2. Отправьте в этой группе команду /bindgroup от имени администратора.',
    settingsGroupBound: (title: string) => `Группа «${escapeHtml(title)}» подключена для уведомлений ✅`,
    settingsGroupBoundConfirmInGroup: 'Эта группа подключена для уведомлений о записях ✅',
    settingsNotAdminInGroup: 'Команда /bindgroup доступна только администраторам барбершопа.',
  },

  group: {
    newBooking: (v: GroupNotifyView) =>
      `🟢 Новая запись\n👤 ${escapeHtml(v.clientName)}\n💈 ${escapeHtml(v.barberName)}\n✂️ ${escapeHtml(v.serviceName)}\n📅 ${v.dateLabel}\n🕒 ${v.timeLabel}`,
    cancelled: (v: GroupNotifyView) =>
      `🔴 Запись отменена\n👤 ${escapeHtml(v.clientName)}\n💈 ${escapeHtml(v.barberName)}\n✂️ ${escapeHtml(v.serviceName)}\n📅 ${v.dateLabel}\n🕒 ${v.timeLabel}`,
    rescheduled: (v: GroupNotifyView, oldDateLabel: string, oldTimeLabel: string) =>
      `🟡 Запись перенесена\n👤 ${escapeHtml(v.clientName)}\n💈 ${escapeHtml(v.barberName)}\n✂️ ${escapeHtml(v.serviceName)}\nБыло: 📅 ${oldDateLabel} 🕒 ${oldTimeLabel}\nСтало: 📅 ${v.dateLabel} 🕒 ${v.timeLabel}`,
  },
};
