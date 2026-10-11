(function (root, factory) {
  var model = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = model;
  else root.FutureBuiltSchedule = model;
}(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  var DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var COVERAGE = ['all-calls', 'missed-calls', 'after-hours'];
  var COVERAGE_LABELS = { 'all-calls': 'All calls', 'missed-calls': 'Missed calls', 'after-hours': 'After-hours' };
  var DAY = 1440;
  var WEEK = 10080;

  function record(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
  function dayNumber(value) { return Number.isInteger(value) && value >= 0 && value <= 6; }
  function unique(values) { return values.filter(function (value, index) { return values.indexOf(value) === index; }); }
  function issue(code, path, message, extra) { return Object.assign({ code: code, path: path, message: message }, extra || {}); }
  function parseTime(value) {
    if (typeof value !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
    return Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
  }
  function formatTime(minutes) {
    var local = ((minutes % DAY) + DAY) % DAY;
    return String(Math.floor(local / 60)).padStart(2, '0') + ':' + String(local % 60).padStart(2, '0');
  }
  function missingTime(value) { return value === '' || value === undefined || value === null; }
  function to12HourParts(value) {
    var minutes = parseTime(value);
    if (minutes === null) return { hour: '', minute: '', period: '' };
    var hour = Math.floor(minutes / 60);
    return { hour: String(hour % 12 || 12), minute: String(minutes % 60).padStart(2, '0'), period: hour < 12 ? 'AM' : 'PM' };
  }
  function from12HourParts(parts) {
    if (!record(parts) || typeof parts.hour !== 'string' || !/^(?:[1-9]|1[0-2])$/.test(parts.hour) || typeof parts.minute !== 'string' || !/^[0-5]\d$/.test(parts.minute) || (parts.period !== 'AM' && parts.period !== 'PM')) return '';
    var hour = Number(parts.hour) % 12 + (parts.period === 'PM' ? 12 : 0);
    return String(hour).padStart(2, '0') + ':' + parts.minute;
  }
  function displayTime12(value) {
    var parts = to12HourParts(value);
    return parts.hour ? parts.hour + ':' + parts.minute + ' ' + parts.period : 'Not set';
  }
  function describeTime(value) { return missingTime(value) ? 'Not set' : (parseTime(value) === null ? 'Invalid time' : displayTime12(value)); }
  function validateTimeZone(timeZone, intlService) {
    if (typeof timeZone !== 'string' || !/^(?:UTC|[A-Za-z][A-Za-z0-9._+-]*(?:\/[A-Za-z0-9._+-]+)+)$/.test(timeZone)) {
      return { valid: false, verified: false, message: 'Choose an IANA time zone, such as America/New_York or America/Los_Angeles.' };
    }
    var service = arguments.length > 1 ? intlService : root.Intl;
    if (!service || typeof service.DateTimeFormat !== 'function') {
      return { valid: true, verified: false, canonical: timeZone, message: 'This browser cannot verify the time zone. Confirm the IANA identifier before implementation.' };
    }
    try {
      var formatter = new service.DateTimeFormat('en', { timeZone: timeZone });
      return { valid: true, verified: true, canonical: formatter.resolvedOptions().timeZone };
    } catch (error) {
      return { valid: false, verified: false, message: 'The time zone is not recognized. Choose a valid IANA time zone.' };
    }
  }
  function createSchedule(timeZone) {
    return {
      version: 1,
      timeZone: typeof timeZone === 'string' ? timeZone : '',
      businessHours: DAY_NAMES.map(function () { return { status: 'not-set', open: '', close: '', coverage: [] }; }),
      forwardingRules: [],
      fallback: { unmatched: null, failure: null }
    };
  }

  // Windows are anchored on their selected start days. Both ends use local wall-clock time.
  // start < end: same day. start > end: end is next day. Equal times are invalid.
  // The result is half-open [start, end), split at the Sunday/week boundary.
  function expandWindow(days, startTime, endTime, metadata) {
    var start = parseTime(startTime);
    var end = parseTime(endTime);
    if (!Array.isArray(days) || !days.length || days.some(function (day) { return !dayNumber(day); })) {
      throw new TypeError('Select at least one valid day (Sunday = 0 through Saturday = 6).');
    }
    if (unique(days).length !== days.length) throw new TypeError('Each selected day must appear only once.');
    if (start === null || end === null) throw new TypeError('Choose complete, valid start and end times, including AM or PM.');
    if (start === end) throw new TypeError('Start and end must differ; use two adjacent windows for a full day.');
    var result = [];
    days.forEach(function (day) {
      var from = day * DAY + start;
      var to = day * DAY + end + (end < start ? DAY : 0);
      var details = Object.assign({}, metadata || {}, { anchorDay: day, crossesMidnight: end < start });
      result.push(Object.assign({}, details, { start: from, end: Math.min(to, WEEK) }));
      if (to > WEEK) result.push(Object.assign({}, details, { start: 0, end: to - WEEK }));
    });
    return result;
  }
  function findOverlaps(intervals) {
    var sorted = intervals.slice().sort(function (a, b) { return a.start - b.start || a.end - b.end; });
    var overlaps = [];
    sorted.forEach(function (left, index) {
      for (var next = index + 1; next < sorted.length && sorted[next].start < left.end; next += 1) {
        var right = sorted[next];
        if (left.start < right.end && right.start < left.end) {
          overlaps.push({ left: left, right: right, start: Math.max(left.start, right.start), end: Math.min(left.end, right.end) });
        }
      }
    });
    return overlaps;
  }
  function validPhone(phone) {
    if (typeof phone !== 'string' || !/^\+?[0-9 ()\-.]+$/.test(phone)) return false;
    var count = phone.replace(/\D/g, '').length;
    return count >= 7 && count <= 15;
  }
  function validateTarget(target, path, errors) {
    if (!record(target) || (target.type !== 'person' && target.type !== 'voicemail')) {
      errors.push(issue('target-required', path, 'Choose a person or voicemail.'));
      return;
    }
    if (target.type === 'person') {
      if (typeof target.name !== 'string' || !target.name.trim()) errors.push(issue('person-name', path + '.name', 'Enter the person’s name.'));
      if (!validPhone(target.phone)) errors.push(issue('person-phone', path + '.phone', 'Enter a phone number with 7–15 digits; spaces, parentheses, dots, dashes and a leading + are allowed.'));
    }
  }
  function validateWindow(start, end, path, errors, warnings, context, label) {
    var startMinutes = parseTime(start);
    var endMinutes = parseTime(end);
    var missingStart = missingTime(start);
    var missingEnd = missingTime(end);
    if (missingStart || missingEnd) {
      var missing = missingStart && missingEnd ? 'Start and end times are' : (missingStart ? 'Start time is' : 'End time is');
      var explanation = context === 'business' ? 'These business hours remain an incomplete draft; no opening is assumed and this does not mean closed.' : 'This forwarding window is an incomplete draft and will not route calls until both times are set.';
      warnings.push(issue(context === 'business' ? 'business-times-not-set' : 'forwarding-times-not-set', path, label + ': ' + missing + ' not set. ' + explanation));
    }
    if (!missingStart && startMinutes === null) errors.push(issue('start-time', path + '.start', 'Choose a valid start time, including AM or PM.'));
    if (!missingEnd && endMinutes === null) errors.push(issue('end-time', path + '.end', 'Choose a valid end time, including AM or PM.'));
    if (startMinutes !== null && endMinutes !== null && startMinutes === endMinutes) errors.push(issue('equal-times', path, 'Start and end must differ. For a full day, use two adjacent windows, such as 12:00 AM–12:00 PM and 12:00 PM–12:00 AM (next day).'));
    return startMinutes !== null && endMinutes !== null && startMinutes !== endMinutes;
  }
  function localSpan(start, end) {
    var startDay = Math.floor(start / DAY) % 7;
    var endDay = Math.floor(end / DAY) % 7;
    return DAY_NAMES[startDay] + ' ' + displayTime12(formatTime(start)) + '–' + (endDay === startDay ? '' : DAY_NAMES[endDay] + ' ') + displayTime12(formatTime(end));
  }
  function hasScheduleData(schedule) {
    if (!record(schedule)) return false;
    return (Array.isArray(schedule.forwardingRules) && schedule.forwardingRules.length > 0) ||
      (Array.isArray(schedule.businessHours) && schedule.businessHours.some(function (entry) {
        return record(entry) && (entry.status !== 'not-set' || Boolean(entry.open) || Boolean(entry.close) || (Array.isArray(entry.coverage) && entry.coverage.length > 0));
      }));
  }
  function validateSchedule(schedule, options) {
    options = options || {};
    var errors = [];
    var warnings = [];
    var information = [];
    var businessIntervals = [];
    var forwardingIntervals = [];
    var incompleteDays = [];
    var incompleteRules = [];
    var zone = { valid: false, verified: false };
    if (!record(schedule)) return { valid: false, complete: false, errors: [issue('schedule-object', '', 'Schedule must be an object.')], warnings: [], information: [], businessIntervals: [], forwardingIntervals: [], timeZone: zone };
    if (schedule.version !== 1) errors.push(issue('schedule-version', 'version', 'Use schedule schema version 1.'));
    var configured = hasScheduleData(schedule);
    var timeZone = Object.prototype.hasOwnProperty.call(options, 'timeZone') ? options.timeZone : schedule.timeZone;
    var fallbackRoute = typeof options.fallbackRoute === 'string' ? options.fallbackRoute.trim() : '';
    var required = configured || options.requireComplete;
    zone = validateTimeZone(timeZone);
    if (!zone.valid && (required || Boolean(timeZone))) errors.push(issue('time-zone', 'timeZone', zone.message));
    else if (zone.valid && !zone.verified) warnings.push(issue('time-zone-unverified', 'timeZone', zone.message));
    if (!Array.isArray(schedule.businessHours) || schedule.businessHours.length !== 7) {
      errors.push(issue('business-days', 'businessHours', 'Provide exactly seven business-day entries, ordered Sunday through Saturday.'));
    } else {
      Array.from(schedule.businessHours).forEach(function (entry, day) {
        var path = 'businessHours[' + day + ']';
        if (!record(entry)) { errors.push(issue('business-day-object', path, 'Provide a business-day entry.')); return; }
        if (['not-set', 'open', 'closed'].indexOf(entry.status) === -1) errors.push(issue('business-status', path + '.status', 'Choose not set, open, or closed.'));
        if (entry.status === 'not-set') {
          incompleteDays.push(day);
          (options.requireComplete ? errors : warnings).push(issue('business-not-set', path + '.status', DAY_NAMES[day] + ' hours are not set; this does not mean closed.'));
        }
        if (!Array.isArray(entry.coverage) || entry.coverage.some(function (value) { return COVERAGE.indexOf(value) === -1; }) || unique(entry.coverage).length !== entry.coverage.length) {
          errors.push(issue('coverage-values', path + '.coverage', 'Choose any combination of all calls, missed calls and after-hours, with no duplicate choices.'));
        } else if (entry.coverage.indexOf('all-calls') !== -1 && entry.coverage.length > 1) {
          information.push(issue('coverage-includes-all', path + '.coverage', DAY_NAMES[day] + ': all calls already includes the other selected coverage. All selections are retained.'));
        }
        if (entry.status === 'open') {
          var windowErrors = [];
          var usable = validateWindow(entry.open, entry.close, path, windowErrors, warnings, 'business', DAY_NAMES[day]);
          if (missingTime(entry.open) || missingTime(entry.close)) incompleteDays.push(day);
          windowErrors.forEach(function (error) { error.path = error.path.replace(/\.start$/, '.open').replace(/\.end$/, '.close'); errors.push(error); });
          if (usable) businessIntervals = businessIntervals.concat(expandWindow([day], entry.open, entry.close, { day: day }));
        } else {
          ['open', 'close'].forEach(function (field) {
            if (!missingTime(entry[field]) && parseTime(entry[field]) === null) errors.push(issue('business-time', path + '.' + field, 'Choose valid business times, including AM or PM.'));
          });
        }
        if (entry.status === 'closed' && Array.isArray(entry.coverage) && entry.coverage.indexOf('after-hours') !== -1) {
          information.push(issue('closed-after-hours', path + '.coverage', DAY_NAMES[day] + ': after-hours applies whenever the business is closed; an overnight opening from the previous day still counts as open.'));
        }
      });
      businessIntervals.forEach(function (span) {
        var nextDay = (span.anchorDay + 1) % 7;
        var entry = schedule.businessHours[nextDay];
        var spills = span.crossesMidnight && span.end % DAY !== 0;
        var carryMessages = entry && entry.status === 'closed' ? warnings : information;
        if (spills && record(entry) && entry.status !== 'open' && !carryMessages.some(function (value) { return value.code === 'overnight-business-carry' && value.day === nextDay; })) {
          carryMessages.push(issue('overnight-business-carry', 'businessHours[' + nextDay + ']', DAY_NAMES[span.anchorDay] + '’s overnight opening continues into ' + DAY_NAMES[nextDay] + '. ' + DAY_NAMES[nextDay] + '’s entry describes openings that start that day.', { day: nextDay }));
        }
      });
      findOverlaps(businessIntervals).forEach(function (overlap) {
        warnings.push(issue('business-overlap', 'businessHours[' + overlap.right.day + ']', DAY_NAMES[overlap.left.day] + ' and ' + DAY_NAMES[overlap.right.day] + ' openings overlap on ' + localSpan(overlap.start, overlap.end) + '. The business is open during this overlap; simplify or confirm the hours.', { days: [overlap.left.day, overlap.right.day], start: overlap.start, end: overlap.end }));
      });
    }
    if (!Array.isArray(schedule.forwardingRules)) errors.push(issue('forwarding-rules', 'forwardingRules', 'Forwarding rules must be an array.'));
    else {
      var ids = [];
      Array.from(schedule.forwardingRules).forEach(function (rule, index) {
        var path = 'forwardingRules[' + index + ']';
        if (!record(rule)) { errors.push(issue('forwarding-rule-object', path, 'Provide a forwarding-rule object.')); return; }
        if (typeof rule.id !== 'string' || !rule.id.trim()) errors.push(issue('rule-id', path + '.id', 'Each rule needs a nonempty ID.'));
        else if (ids.indexOf(rule.id) !== -1) errors.push(issue('duplicate-rule-id', path + '.id', 'Each rule must have a unique ID.'));
        else ids.push(rule.id);
        var daysValid = Array.isArray(rule.days) && rule.days.length > 0 && rule.days.every(dayNumber) && unique(rule.days).length === rule.days.length;
        if (!daysValid) errors.push(issue('rule-days', path + '.days', 'Select one or more unique days from Sunday through Saturday.'));
        var timeValid = validateWindow(rule.start, rule.end, path, errors, warnings, 'forwarding', 'Window ' + (index + 1));
        if (missingTime(rule.start) || missingTime(rule.end)) incompleteRules.push(index);
        validateTarget(rule.target, path + '.target', errors);
        if (daysValid && timeValid) forwardingIntervals = forwardingIntervals.concat(expandWindow(rule.days, rule.start, rule.end, { ruleIndex: index, ruleId: rule.id }));
      });
      findOverlaps(forwardingIntervals).forEach(function (overlap) {
        errors.push(issue('forwarding-overlap', 'forwardingRules[' + overlap.right.ruleIndex + ']', 'Rules ' + (overlap.left.ruleIndex + 1) + ' and ' + (overlap.right.ruleIndex + 1) + ' overlap on ' + localSpan(overlap.start, overlap.end) + '. Adjust or combine the windows, even when their destinations match.', { ruleIndices: [overlap.left.ruleIndex, overlap.right.ruleIndex], start: overlap.start, end: overlap.end }));
      });
    }
    if (!fallbackRoute) {
      if (!record(schedule.fallback)) {
        if (required) errors.push(issue('fallback-required', 'fallback', 'Choose fallbacks for unmatched calls and forwarding failures.'));
      } else {
        if (required || schedule.fallback.unmatched) validateTarget(schedule.fallback.unmatched, 'fallback.unmatched', errors);
        if (required || schedule.fallback.failure) validateTarget(schedule.fallback.failure, 'fallback.failure', errors);
      }
    }
    return { valid: errors.length === 0, complete: errors.length === 0 && incompleteDays.length === 0 && incompleteRules.length === 0 && zone.verified, configured: Boolean(configured), errors: errors, warnings: warnings, information: information, businessIntervals: businessIntervals, forwardingIntervals: forwardingIntervals, timeZone: zone };
  }
  function copyBusinessDay(schedule, sourceDay, targetDays) {
    if (!record(schedule) || !Array.isArray(schedule.businessHours) || schedule.businessHours.length !== 7 || !dayNumber(sourceDay) || !record(schedule.businessHours[sourceDay]) || !Array.isArray(schedule.businessHours[sourceDay].coverage)) throw new TypeError('Choose an existing source day from a seven-day business schedule.');
    if (!Array.isArray(targetDays) || targetDays.some(function (day) { return !dayNumber(day); })) throw new TypeError('Choose valid destination days.');
    var source = schedule.businessHours[sourceDay];
    var hours = schedule.businessHours.map(function (entry, day) {
      var selected = targetDays.indexOf(day) !== -1;
      var value = selected ? source : entry;
      var copy = Object.assign({}, value, { coverage: Array.isArray(value.coverage) ? value.coverage.slice() : value.coverage });
      if (record(value.timeParts)) {
        copy.timeParts = {};
        Object.keys(value.timeParts).forEach(function (field) {
          copy.timeParts[field] = record(value.timeParts[field]) ? Object.assign({}, value.timeParts[field]) : value.timeParts[field];
        });
      }
      return copy;
    });
    // Forwarding rules and fallbacks retain their existing identities; only business-day data is copied.
    return Object.assign({}, schedule, { businessHours: hours });
  }
  function targetDescription(target) {
    if (!record(target)) return 'Not set';
    if (target.type === 'voicemail') return 'Voicemail';
    if (target.type === 'person') return (typeof target.name === 'string' && target.name.trim() ? target.name.trim() : 'Person not named') + ' (' + (typeof target.phone === 'string' && target.phone ? target.phone : 'phone not set') + ')';
    return 'Invalid destination';
  }
  function describeSchedule(schedule, options) {
    options = options || {};
    var validation = validateSchedule(schedule, options);
    var timeZone = Object.prototype.hasOwnProperty.call(options, 'timeZone') ? options.timeZone : (record(schedule) ? schedule.timeZone : '');
    var lines = ['Call handling plan', 'Time zone: ' + (typeof timeZone === 'string' && timeZone ? timeZone : 'Not set'), 'Times repeat weekly in this time zone and follow its daylight-saving rules.', 'Business hours:'];
    var hours = record(schedule) && Array.isArray(schedule.businessHours) ? schedule.businessHours : [];
    DAY_NAMES.forEach(function (name, day) {
      var entry = hours[day];
      var description = 'Not set (not assumed closed)';
      if (record(entry) && entry.status === 'closed') description = 'Closed (no opening starts this day)';
      if (record(entry) && entry.status === 'open') {
        var open = parseTime(entry.open);
        var close = parseTime(entry.close);
        description = describeTime(entry.open) + '–' + describeTime(entry.close);
        if (missingTime(entry.open) || missingTime(entry.close)) description = 'Draft hours: ' + description + ' (incomplete; not assumed closed)';
        else if (open === null || close === null || open === close) description = 'Hours need correction: ' + description + ' (no opening assumed)';
        else if (close < open) description += ' (next day, ' + DAY_NAMES[(day + 1) % 7] + ')';
      }
      var coverage = record(entry) && Array.isArray(entry.coverage) ? entry.coverage.map(function (value) { return COVERAGE_LABELS[value] || 'Invalid coverage'; }).join(', ') : '';
      lines.push(name + ': ' + description + '; agent coverage: ' + (coverage || 'None selected') + '.');
    });
    lines.push('Unset or incomplete hours remain unknown; they do not mean closed. Business-hour windows are anchored on their start day; an overnight opening may continue into a day marked closed or not set. Daily agent coverage applies on its selected calendar day.');
    lines.push('Forwarding windows (selected days are start days):');
    var rules = record(schedule) && Array.isArray(schedule.forwardingRules) ? schedule.forwardingRules : [];
    if (!rules.length) lines.push('None. All calls use the unmatched-call fallback.');
    rules.forEach(function (rule, index) {
      if (!record(rule)) { lines.push('Rule ' + (index + 1) + ': Invalid rule.'); return; }
      var days = Array.isArray(rule.days) && rule.days.length ? rule.days.map(function (day) { return DAY_NAMES[day] || 'Invalid day'; }).join(', ') : 'Days not set';
      var overnight = parseTime(rule.start) !== null && parseTime(rule.end) !== null && parseTime(rule.end) < parseTime(rule.start);
      var missing = missingTime(rule.start) || missingTime(rule.end);
      var path = 'forwardingRules[' + index + ']';
      var invalid = validation.errors.some(function (error) { return error.path === path || error.path.indexOf(path + '.') === 0 || (Array.isArray(error.ruleIndices) && error.ruleIndices.indexOf(index) !== -1); });
      var window = days + ', ' + describeTime(rule.start) + '–' + describeTime(rule.end) + (overnight ? ' (next day)' : '');
      if (missing || invalid) lines.push('Rule ' + (index + 1) + ': ' + (missing ? 'Draft (inactive; times not set)' : 'Needs correction (inactive)') + ', ' + window + '; planned destination: ' + targetDescription(rule.target) + '. No calls route through this window.');
      else lines.push('Rule ' + (index + 1) + ': ' + window + ' → ' + targetDescription(rule.target) + '.');
    });
    var fallback = record(schedule) && record(schedule.fallback) ? schedule.fallback : {};
    var fallbackRoute = typeof options.fallbackRoute === 'string' ? options.fallbackRoute.trim() : '';
    lines.push('Unmatched calls: ' + (fallbackRoute || targetDescription(fallback.unmatched)) + '.');
    lines.push('If forwarding fails: ' + (fallbackRoute || targetDescription(fallback.failure)) + '.');
    lines.push('Start times are inclusive; end times are exclusive. After-hours forwarding uses these explicit windows; changing business hours does not change forwarding rules.');
    lines.push('Plan only. No live phone routing is configured. Confirm provider handling of repeated or skipped daylight-saving times and forwarding failures before implementation.');
    if (validation.errors.length) lines.push('Needs correction: ' + validation.errors.map(function (value) { return value.message; }).join(' '));
    if (validation.warnings.length) lines.push('Needs review: ' + validation.warnings.map(function (value) { return value.message; }).join(' '));
    if (validation.information.length) lines.push('Notes: ' + validation.information.map(function (value) { return value.message; }).join(' '));
    return lines.join('\n');
  }
  function inspectAt(schedule, day, time, options) {
    if (!dayNumber(day) || parseTime(time) === null) throw new TypeError('Choose a valid day and time, including AM or PM.');
    var validation = validateSchedule(schedule, options);
    if (!validation.valid) throw new TypeError('Correct schedule validation errors before previewing call handling.');
    var minute = day * DAY + parseTime(time);
    var openings = validation.businessIntervals.filter(function (span) { return span.start <= minute && minute < span.end; });
    var matches = validation.forwardingIntervals.filter(function (span) { return span.start <= minute && minute < span.end; });
    var entry = schedule.businessHours[day];
    var rule = matches.length ? schedule.forwardingRules[matches[0].ruleIndex] : null;
    return {
      businessState: openings.length ? 'open' : (entry.status === 'not-set' || (entry.status === 'open' && (missingTime(entry.open) || missingTime(entry.close))) ? 'not-set' : 'closed'),
      openingStartDays: unique(openings.map(function (span) { return span.anchorDay; })),
      coverage: entry.coverage.slice(),
      forwarding: rule ? { matched: true, ruleId: rule.id, target: Object.assign({}, rule.target) } : { matched: false, ruleId: null, target: options && typeof options.fallbackRoute === 'string' && options.fallbackRoute.trim() ? { type: 'custom', description: options.fallbackRoute.trim() } : Object.assign({}, schedule.fallback && schedule.fallback.unmatched) },
      failureFallback: options && typeof options.fallbackRoute === 'string' && options.fallbackRoute.trim() ? { type: 'custom', description: options.fallbackRoute.trim() } : Object.assign({}, schedule.fallback && schedule.fallback.failure)
    };
  }
  return { DAY_NAMES: DAY_NAMES.slice(), COVERAGE: COVERAGE.slice(), createSchedule: createSchedule, parseTime: parseTime, to12HourParts: to12HourParts, from12HourParts: from12HourParts, displayTime12: displayTime12, validateTimeZone: validateTimeZone, expandWindow: expandWindow, findOverlaps: findOverlaps, hasScheduleData: hasScheduleData, validateSchedule: validateSchedule, copyBusinessDay: copyBusinessDay, describeSchedule: describeSchedule, inspectAt: inspectAt };
}));
