<template>
  <div class="detail" v-if="loading === 1">
    <div class="detail-title df-between">
      <div
        class="df-between"
        @click="hasHistory() ? $router.go(-1) : $router.push('/')"
      >
        <button class="detail-btn">
          <i class="ico-rounded-left"></i>
        </button>
        <h1 class="fz-xxl" v-text="name"></h1>
      </div>
      <div>
        <button class="detail-btn" onclick="window.print()">
          <i class="ico-print"></i>
        </button>
      </div>
    </div>
    <SlideShow :images="item.Images || []" :name="name" />
    <h2 class="fz-md c-main">
      <i class="ico-info-square"></i>
      <span v-text="' ' + modeTitle + '資訊'"></span>
    </h2>
    <div class="detail-info bdrs-sm">
      <p v-if="date.same">
        <i class="ico-calendar"></i>
        <span> 活動日期：</span>
        <span v-text="date.start"></span>
      </p>
      <p v-else-if="date.start">
        <i class="ico-calendar"></i>
        <span> 活動期間：</span>
        <span v-text="date.start + ' ~ ' + date.end"></span>
      </p>
      <p v-if="item.ServiceTimeInfo">
        <i class="ico-clock-time"></i>
        <span> 開放時段：</span>
        <span v-text="item.ServiceTimeInfo"></span>
      </p>
      <p v-if="fee">
        <i class="ico-ticket"></i>
        <span> 門票費用：</span>
        <span v-text="fee"></span>
      </p>
      <p v-if="address">
        <i class="ico-location-pin"></i>
        <span v-text="` ${modeTitle}地點：`"></span>
        <span v-text="address"></span>
      </p>
      <p v-if="phone">
        <i class="ico-ui-touch-phone"></i>
        <span> 聯絡電話：</span>
        <a :href="`tel:${phone}`" v-text="phone"></a>
      </p>
      <p v-if="item.WebsiteUrl">
        <i class="ico-earth"></i>
        <span> 官方網站：</span>
        <a :href="item.WebsiteUrl" target="_blank">點我前往</a>
      </p>
      <p v-if="organizer">
        <i class="ico-people"></i>
        <span> 主辦單位：</span>
        <span v-text="organizer"></span>
      </p>
      <p v-if="item.Remarks">
        <i class="ico-ui-text-chat"></i>
        <span> 備註說明：</span>
        <span v-text="item.Remarks"></span>
      </p>
      <p v-if="classes.length">
        <i class="ico-tags"></i>
        <span v-text="` ${modeTitle}標籤：`"></span>
        <router-link
          v-for="tag in classes"
          :key="tag"
          :to="`/${mode}/T/${city}/${tag}/`"
          class="detail-tag bdrs-sm"
          v-text="tag"
        ></router-link>
      </p>
    </div>
    <h2 class="fz-md c-main">
      <i class="ico-google-talk"></i>
      <span v-text="' ' + modeTitle + '介紹'"></span>
    </h2>
    <pre class="detail-pre" v-text="description"></pre>
    <h2 class="fz-md c-main"><i class="ico-bus"></i> 交通方式</h2>
    <pre class="detail-pre" v-text="traffic"></pre>
    <pre class="detail-pre" v-text="item.ParkingInfo"></pre>
    <div class="bdrs-sm doNotPrint">
      <iframe
        width="100%"
        height="250"
        loading="lazy"
        v-if="mode === 'Activity'"
        :src="`https://maps.google.com/maps?q=${item.PositionLat},${item.PositionLon}&hl=zh-TW&z=16&amp;output=embed`"
      >
      </iframe>
      <iframe
        width="100%"
        height="250"
        loading="lazy"
        v-else
        :src="`https://maps.google.com/maps?q=${name}+${name
          .split('')
          .join('+')}&hl=zh-TW&z=16&amp;output=embed`"
      >
      </iframe>
    </div>
    <div class="space"></div>
    <template v-for="n in nearby" :key="n.mode">
      <div :class="['df-between', n.color]">
        <h2 class="fz-md"><i :class="n.icon"></i> {{ n.title }}</h2>
        <router-link
          :to="`/${n.mode}/${item.PositionLat}/${item.PositionLon}/`"
          class="detail-more"
        >
          More
        </router-link>
      </div>
      <Recommend
        lazy
        :recMode="n.mode"
        :lat="item.PositionLat"
        :lon="item.PositionLon"
        :page="parseInt(1)"
        :amount="n.amount"
      />
    </template>
  </div>
  <div class="detail" v-if="loading <= 0">
    <Error v-if="loading === -1" />
    <div class="loading-title bdrs-sm"></div>
    <div class="loading-box bdrs-xl"></div>
    <div class="loading-title bdrs-sm"></div>
    <div class="loading-text bdrs-sm"></div>
    <div class="loading-text bdrs-sm"></div>
    <div class="loading-text bdrs-sm"></div>
    <div class="loading-title bdrs-sm"></div>
    <div class="loading-text bdrs-sm"></div>
    <div class="loading-text bdrs-sm"></div>
    <div class="loading-text bdrs-sm"></div>
  </div>
</template>

<script>
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { getDetail } from "../api";
import { modeLib } from "../lib.js";
import {
  nameOf,
  addressOf,
  phoneOf,
  classesOf,
  feeOf,
  eventDate,
  organizerOf,
  paragraphs,
  trafficText,
} from "../format.js";
import SlideShow from "../components/SlideShow.vue";
import Recommend from "../components/Recommend.vue";
import Error from "../components/Error.vue";

export default {
  name: "Detail",
  components: { SlideShow, Recommend, Error },
  props: { mode: String, city: String },
  emits: ["setMode"],
  setup(props, { emit }) {
    const loading = ref(0);
    const hasHistory = () => window.history.length > 2;
    const route = useRoute();
    const router = useRouter();
    const item = ref(null); // V2 原始資料
    const nearby = [
      { mode: "ScenicSpot", color: "c-sce", icon: "ico-beach", title: "查看鄰近的景點", amount: "3" },
      { mode: "Restaurant", color: "c-res", icon: "ico-restaurant", title: "查看鄰近的餐飲", amount: "3" },
      { mode: "Hotel", color: "c-htl", icon: "ico-hotel", title: "查看鄰近的旅宿", amount: "2" },
      { mode: "Activity", color: "c-act", icon: "ico-flag-alt-2", title: "查看鄰近的活動", amount: "4" },
    ];
    // 以下為畫面顯示用的資料
    const modeTitle = computed(() => modeLib[props.mode].title);
    const name = computed(() => nameOf(props.mode, item.value));
    const address = computed(() => addressOf(item.value));
    const phone = computed(() => phoneOf(item.value));
    const classes = computed(() => classesOf(props.mode, item.value));
    const fee = computed(() => feeOf(item.value));
    const date = computed(() => eventDate(item.value));
    const organizer = computed(() => organizerOf(item.value));
    const description = computed(() => paragraphs(item.value.Description));
    const traffic = computed(() => trafficText(item.value.TrafficInfo));
    const loadData = () => {
      if (!route.params.ID) router.replace({ name: "Home" });
      getDetail(route.params.ID)
        .then((data) => {
          emit("setMode", data.mode);
          if (data.mode !== props.mode) throw new Error();
          item.value = data.item;
          document.title = name.value + " - Travel Guide";
          setTimeout(() => (loading.value = 1), 500);
          window.scrollTo({ top: 0, behavior: "smooth" });
        })
        .catch(() => (loading.value = -1));
    };

    onMounted(() => loadData());

    return {
      loading,
      hasHistory,
      item,
      nearby,
      modeTitle,
      name,
      address,
      phone,
      classes,
      fee,
      date,
      organizer,
      description,
      traffic,
    };
  },
};
</script>

<style lang="scss" scoped>
@import "../assets/scss/_variables.scss";

.detail {
  padding: min(2rem, 4vw);
  &-title {
    justify-content: flex-end;
    > *:nth-child(1) {
      margin-right: auto;
    }
  }
  &-btn {
    margin: 0 min(0.5rem, 1vw);
    padding: 0.3rem 0.5rem;
    font-size: 1.5rem;
    color: $c_main;
    background-color: transparent;
    border: none;
    border-radius: 0.5rem;
    outline: none;
    cursor: pointer;
    &:hover {
      color: $c_light;
      background-color: $c_main;
    }
  }
  &-info {
    padding: min(1rem, 3vw);
    background: linear-gradient(to right, #ffffffdd, #ffffffdd), $c_main;
    > p {
      margin-left: 6.2em;
      padding-bottom: 0.5rem;
      text-indent: -6.2em;
      white-space: break-spaces;
    }
  }
  &-pre {
    padding: 0 min(1rem, 3vw);
    text-align: justify;
    white-space: pre-line;
  }
  &-tag {
    margin: 0 0.3rem;
    padding: 0.2rem 0.5rem 0.3rem;
    line-height: 3rem;
    color: $c_dark;
    background-color: $c_main;
    white-space: nowrap;
    text-decoration: none;
    transition: color 0.5s;
    &:hover {
      color: $c_light;
    }
  }
  &-more {
    text-decoration: none;
    &:hover {
      text-decoration: underline;
    }
  }
}
.space {
  position: relative;
  margin: 3rem auto;
  width: 15px;
  height: 15px;
  background-color: $c_main;
  transform: rotate(45deg);
  &::before,
  &::after {
    content: "";
    position: absolute;
    top: 0;
    width: 15px;
    height: 15px;
    background-color: $c_main;
    transform: translate(-50px, 50px);
  }
  &::after {
    transform: translate(50px, -50px);
  }
}
.loading {
  &-box {
    @include background;
    padding-top: 300px;
  }
  &-title {
    @include background;
    width: 40%;
    max-width: 500px;
    height: 3rem;
    margin: 1rem 0;
    animation-delay: 0.08s;
  }
  &-text {
    @include background;
    min-height: 1.5rem;
    margin-bottom: 0.5rem;
    animation-delay: 0.1s;
  }
}
</style>
