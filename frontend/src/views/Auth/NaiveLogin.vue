<template>
  <div class="desktop-auth min-h-[100dvh] flex flex-col items-center gap-3 sm:gap-4 bg-background ac-grass-pattern px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-4 relative overflow-hidden">
    <div class="self-end shrink-0 z-10">
      <LocaleSwitcher />
    </div>
    <!-- 背景装饰：飘过的叶子 -->
    <div class="ac-grove-decoration absolute -left-12 top-12 w-32 h-32 text-ac-grass-light opacity-50 animate-bounce-soft pointer-events-none" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="currentColor" class="w-full h-full"><path d="M12 2 C 5 5, 4 14, 12 22 C 20 14, 19 5, 12 2 Z" /></svg>
    </div>
    <div class="ac-grove-decoration absolute -right-10 bottom-16 w-24 h-24 text-ac-sun opacity-40 animate-wiggle pointer-events-none" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="currentColor" class="w-full h-full"><circle cx="12" cy="12" r="6" /></svg>
    </div>

    <AcCard padding="lg" rounded="3xl" shadow="lg" class="w-full max-w-sm my-auto shrink-0 bg-card border-2 border-ac-sand relative z-10">
      <!-- Header -->
      <div class="text-center mb-5 sm:mb-7">
        <div class="inline-flex items-center justify-center size-14 sm:size-16 rounded-3xl bg-ac-grass-light/40 border-2 border-ac-grass shadow-md mb-3 sm:mb-4">
          <img src="@/assets/logo.svg" alt="Anidog" class="size-10 sm:size-12" />
        </div>
        <h1 class="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">Anidog</h1>
        <p class="text-xs sm:text-sm text-muted-foreground mt-1.5">{{ t('auth.welcome') }}</p>
      </div>

      <!-- Form -->
      <form @submit.prevent="handleSubmit" class="space-y-4">
        <div class="space-y-1.5">
          <label class="text-sm font-bold text-foreground">{{ t('auth.username') }}</label>
          <AcInput v-model="formValue.username" :placeholder="t('auth.usernamePlaceholder')" required size="lg" autocomplete="username">
            <template #prefix>
              <PersonOutline class="size-4" />
            </template>
          </AcInput>
        </div>

        <div class="space-y-1.5">
          <label class="text-sm font-bold text-foreground">{{ t('auth.password') }}</label>
          <AcInput v-model="formValue.password" type="password" :placeholder="t('auth.passwordPlaceholder')" required size="lg" autocomplete="current-password">
            <template #prefix>
              <LockClosedOutline class="size-4" />
            </template>
          </AcInput>
        </div>

        <AcCheckbox v-model="rememberMe">{{ t('auth.remember') }}</AcCheckbox>

        <AcButton type="submit" variant="primary" size="lg" block :loading="loading">
          {{ loading ? t('auth.loggingIn') : t('auth.login') }}
        </AcButton>
      </form>

      <p class="text-center text-sm text-muted-foreground mt-6">
        {{ t('auth.noAccount') }}
        <router-link to="/auth/register" class="text-ac-grass-dark font-bold hover:underline">{{ t('auth.registerNow') }}</router-link>
      </p>
    </AcCard>
  </div>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '../../stores/auth'
import { useToast } from '../../composables/useToast'
import { PersonOutline, LockClosedOutline } from '@vicons/ionicons5'
import { AcCard, AcInput, AcButton, AcCheckbox } from '../../components/ac'
import LocaleSwitcher from '../../components/Common/LocaleSwitcher.vue'
import { useI18n } from 'vue-i18n'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const toast = useToast()
const { t } = useI18n({ useScope: 'global' })

const loading = ref(false)
const rememberMe = ref(false)

const formValue = reactive({
  username: '',
  password: '',
})

const handleSubmit = async () => {
  loading.value = true
  try {
    await authStore.login({
      username: formValue.username,
      password: formValue.password,
      remember: rememberMe.value,
    })
    toast.success(t('auth.loginSuccess'))
    const redirectPath = route.query.redirect || '/'
    router.push(redirectPath)
  } catch (error) {
    toast.error(error.message || t('auth.loginFailed'))
  } finally {
    loading.value = false
  }
}
</script>
