<script>
import { useSettingStore } from '@/stores/setting.js'
import { setI18nLocale } from '@/i18n/index.js'
import { setDayLocale } from '@/utils/day.js'

export default {
  onLaunch() {
    const settingStore = useSettingStore()
    setI18nLocale(settingStore.lang)
    setDayLocale(settingStore.lang)
    settingStore.loadWebsiteConfig()
  },
}
</script>

<style lang="scss">
@import '@/styles/theme.scss';

view,
text,
scroll-view,
input,
textarea,
button {
  box-sizing: border-box;
}

button::after {
  border: none;
}
</style>
