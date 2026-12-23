<template>

  <div class="main-board">

    <!-- 域名授权验证提示 - 如果不需要域名授权功能，移除此组件即可 -->


    

    <!-- 内容区域 - 路由视图 -->

    <div class="content-area">

      <router-view v-slot="{ Component }">

        <transition name="content-transition" mode="out-in" appear>

          <div class="view-wrapper" :key="$route.path">

            <component :is="Component" />

          </div>

        </transition>

      </router-view>

    </div>

    

  </div>

</template>



<script>

import { ref, onMounted } from 'vue';



import DomainAuthAlert from '@/components/common/DomainAuthAlert.vue';



export default {

  name: 'MainBoard',

  components: {

    DomainAuthAlert

  },

  setup() {




    onMounted(() => {


    });





  }

};

</script>



<style lang="scss" scoped>

.main-board {

  min-height: 100vh;
  background: radial-gradient(ellipse 90% 460px at 50% 0, rgba(var(--theme-color-rgb), 0.075), transparent);

  position: relative;

  overflow-x: hidden;

  z-index: 1;

}



.content-area {

  padding: 2rem 1rem;

  padding-top: 80px; 

  

  @media (min-width: 768px) {

    padding: 2rem;

    padding-top: 90px;

  }

  

  @media (min-width: 1200px) {

    padding: 2rem 4rem;

    padding-top: 90px;

  }

}



@media (max-width: 768px) {
  .content-area {
    padding-bottom: calc(104px + env(safe-area-inset-bottom));
  }
}

.content-transition-enter-active {
  transition: opacity 160ms ease-out;
}
.content-transition-leave-active {
  transition: opacity 80ms ease-in;
}
.content-transition-enter-from,
.content-transition-leave-to {
  opacity: 0;
}

.view-wrapper {

  width: 100%;

  height: 100%;

}

</style> 
