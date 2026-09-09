# Evidence basis for “Should I Work Out Now?”

## Product conclusion

A universal clock-time cutoff is not supported by current evidence. The most defensible general rule is to relate exercise timing to the person's habitual bedtime, account for exercise intensity, protect the expected sleep window, and otherwise prioritize the time at which the person can exercise consistently.

The first implementation therefore asks when the visitor plans to sleep. It returns **No** during the expected seven-hour sleep window and during the final two hours before bedtime. At other times it returns **Yes**. The bedtime stays in local browser storage and the calculation uses the device's local clock.

This is a conservative product heuristic for a generic workout, not a medical prescription. Light activity close to bedtime may be compatible with sleep for many people, while long or strenuous sessions may require more than two hours of recovery.

## Findings

### There is no established best clock time for everyone

A 2023 systematic review and meta-analysis found little evidence that morning or evening training produces superior health or performance improvements overall. Some performance benefits appeared when training and testing occurred at the same time, but most included studies had a high risk of bias. A 2022 systematic review of 35 studies likewise found no consistent evidence that physical activity at one time of day produces better health outcomes than another.

The product should therefore avoid claims such as “morning is always better” or “training after 10 p.m. is bad.” Chronotype, habitual training time, sleep schedule, food, caffeine, environmental conditions, and personal constraints all affect the response.

### Evening exercise is not automatically harmful to sleep

A 2019 meta-analysis of 23 studies found that evening exercise generally did not worsen sleep and showed small improvements in some sleep measures. Its important exception was vigorous exercise ending within one hour of bedtime, which might impair sleep onset, duration, and efficiency.

A 2021 meta-analysis focused on high-intensity evening exercise found that sessions ending two to four hours before bedtime did not disrupt sleep in healthy young and middle-aged adults. A 2022 network meta-analysis reached a similar overall conclusion, although high-intensity exercise slightly reduced REM sleep in its pooled estimates.

These results argue against using a fixed early-evening “No.” They also support treating proximity to sleep as more relevant than the number displayed on the clock.

### Later and harder sessions may require more recovery time

A large 2025 observational study analyzed 4,084,354 person-nights from 14,689 physically active adults. Later exercise and greater exercise strain were associated with later sleep onset, shorter duration, lower sleep quality, higher nighttime resting heart rate, and lower heart-rate variability. Sessions ending at least four hours before habitual sleep onset were not associated with sleep changes. Light or moderate sessions ending more than about two hours before sleep were similar to non-exercise nights.

The study is unusually large and reflects real-world behavior, but it is observational, relies on wearable-derived measures, and included a predominantly male, physically active sample. It supports a dose-response model rather than proving that late exercise caused every observed sleep difference.

For a simple binary product that does not yet ask workout intensity or duration, a two-hour buffer is a reasonable, understandable compromise. Future versions should ask whether the planned session is light, moderate, or strenuous. A strenuous option can recommend a four-hour buffer, while a light option can remain available closer to bedtime.

### Performance varies, but individual consistency matters

Athletic performance can vary over the day, and many people show higher output later in the day. However, systematic reviews find substantial variation across individuals and tasks. Familiarity with training at a particular time and a longer warm-up can reduce morning performance differences.

The Now feature should optimize for a safe opportunity to move, not promise peak performance. It should encourage a thorough warm-up in the morning and respect the user's established routine.

### Metabolic and cardiovascular evidence does not justify a universal cutoff

A 2024 systematic review and meta-analysis found no clear morning-versus-evening difference in 24-hour glucose outcomes and rated the certainty of the evidence as low. A 2023 meta-analysis likewise found no significant morning-versus-evening difference in acute blood pressure or blood glucose responses.

This evidence reinforces a flexible public-health message: doing the activity consistently matters more than selecting a supposedly perfect hour.

### Sleep deserves explicit protection

The American Academy of Sleep Medicine and Sleep Research Society recommend that adults sleep seven or more hours regularly. The seven-hour window in the product is based on that minimum general recommendation. Individual needs vary, and the app cannot detect illness, sleep debt, shift work, or a sleep disorder.

## Decision rule

Inputs:

- Current local time from the device.
- User-selected planned bedtime, defaulting to 23:00.
- A seven-hour expected sleep window.
- A two-hour pre-sleep recovery buffer for an unspecified workout.

Output:

1. **No** from the selected bedtime through the following seven hours.
2. **No** during the two hours immediately before the selected bedtime.
3. **Yes** at all other times.

The wording accompanying **No** focuses on sleep, preparation, and recovery rather than guilt. The result is recalculated when the bedtime changes, when the minute changes, and when the visitor returns to the tab.

## Limitations and next iteration

- The rule targets generally healthy adults and is not medical advice.
- It does not know the visitor's health, fatigue, recent training load, workout duration, caffeine intake, injury status, or clinician recommendations.
- A bedtime chosen for the current night is more useful than a fixed global hour, but it still simplifies irregular schedules and shift work.
- “No” means “do not begin a generic workout now”; gentle mobility or relaxation may still be appropriate.
- The next iteration should include a light/moderate/strenuous selector. Suggested research-informed buffers are: allow light activity outside the sleep window, reserve roughly two hours for moderate sessions, and prefer four hours for strenuous sessions when sleep optimization is the priority.

## Sources

1. Bruggisser F, et al. “[Best Time of Day for Strength and Endurance Training to Improve Health and Performance? A Systematic Review with Meta-analysis](https://pubmed.ncbi.nlm.nih.gov/37208462/).” *Sports Medicine - Open*, 2023.
2. Janssen P, et al. “[Timing of physical activity within the 24-hour day and its influence on health: a systematic review](https://pubmed.ncbi.nlm.nih.gov/35481335/).” *Health Promotion and Chronic Disease Prevention in Canada*, 2022.
3. Stutz J, Eiholzer R, Spengler CM. “[Effects of Evening Exercise on Sleep in Healthy Participants: A Systematic Review and Meta-Analysis](https://pubmed.ncbi.nlm.nih.gov/30374942/).” *Sports Medicine*, 2019.
4. Frimpong E, et al. “[The effects of evening high-intensity exercise on sleep in healthy adults: A systematic review and meta-analysis](https://pubmed.ncbi.nlm.nih.gov/34416428/).” *Sleep Medicine Reviews*, 2021.
5. Yue T, et al. “[Different Intensities of Evening Exercise on Sleep in Healthy Adults: A Systematic Review and Network Meta-Analysis](https://pubmed.ncbi.nlm.nih.gov/36540196/).” *Nature and Science of Sleep*, 2022.
6. Leota J, et al. “[Dose-response relationship between evening exercise and sleep](https://www.nature.com/articles/s41467-025-58271-x).” *Nature Communications*, 2025.
7. Dighriri A, et al. “[The impact of the time of day on metabolic responses to exercise in adults: A systematic and meta-analysis review](https://pubmed.ncbi.nlm.nih.gov/39445650/).” *Chronobiology International*, 2024.
8. Cavalcante BR, et al. “[Time of the day of exercise impact on cardiovascular disease risk factors in adults: a systematic review and meta-analysis](https://pubmed.ncbi.nlm.nih.gov/36973109/).” *Journal of Science and Medicine in Sport*, 2023.
9. Watson NF, et al. “[Recommended Amount of Sleep for a Healthy Adult: A Joint Consensus Statement](https://www.aasm.org/resources/pdf/adultsleepdurationconsensus.pdf).” American Academy of Sleep Medicine and Sleep Research Society, 2015.

